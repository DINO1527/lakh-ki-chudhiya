begin;
create or replace function public.create_district_order(
  p_items jsonb, p_idempotency_key uuid, p_customer_name text, p_customer_email text,
  p_customer_phone text, p_delivery_address text, p_delivery_city text,
  p_delivery_postal_code text, p_delivery_note text, p_confirmed_subtotal_minor bigint,
  p_confirmed_quote_hash text, p_guest_access_hash text default null,
  p_payment_method text default 'cod', p_district_code text default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare
  quote jsonb;
  order_result jsonb;
  current_order public.orders%rowtype;
  order_id uuid;
begin
  if p_idempotency_key is null or p_payment_method is null
    or p_payment_method not in ('cod', 'card') then
    raise exception 'Checkout key or payment choice is invalid' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into current_order from public.orders where idempotency_key = p_idempotency_key for update;
  if found then
    order_result := public.create_order(p_items, p_idempotency_key, p_customer_name, p_customer_email,
      p_customer_phone, p_delivery_address, p_delivery_city, p_delivery_postal_code,
      p_delivery_note, p_confirmed_subtotal_minor, p_guest_access_hash);
    if current_order.district_code is distinct from p_district_code or current_order.payment_method <> p_payment_method or current_order.quote_hash is distinct from p_confirmed_quote_hash then
      raise exception 'Checkout key was already used with a different quote' using errcode = '23505';
    end if;
    return order_result || jsonb_build_object('total_minor', current_order.total_minor,
      'discount_minor', current_order.discount_minor, 'delivery_fee_minor', current_order.delivery_fee_minor);
  end if;

  perform variant.id
  from public.product_variants variant
  join public.products product on product.id = variant.product_id
  join jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer) on r.variant_id = variant.id
  where variant.is_active and product.status = 'published'
  order by variant.id for update of variant, product;
  perform 1 from public.offers where is_enabled order by id for share;
  perform 1 from public.store_settings where singleton for share;
  perform 1 from public.delivery_districts where code=p_district_code for share;
 quote := public.quote_delivery_cart(p_items,p_district_code,p_payment_method);
  if quote->>'quote_hash' is distinct from p_confirmed_quote_hash
    or (quote->>'subtotal_minor')::bigint is distinct from p_confirmed_subtotal_minor then
    raise exception 'The visible order quote changed; review the updated totals' using errcode = 'P0001';
  end if;
  if not (quote->>'all_available')::boolean then
    raise exception 'One or more sizes are no longer available' using errcode = '23514';
  end if;
  if not (quote->>'delivery_fee_configured')::boolean then
    raise exception 'Set a delivery fee for every product before checkout' using errcode = '22023';
  end if;
  if p_payment_method = 'cod' and not (quote->>'cod_available')::boolean then
    raise exception 'Cash on delivery is not available for all items in this order' using errcode = '22023';
  end if;

  if p_payment_method = 'card' and (not coalesce((quote->>'card_enabled')::boolean, false) or trim(coalesce(p_customer_email, '')) = '') then
    raise exception 'Card checkout unavailable or email missing' using errcode = '22023';
  end if;

  order_result := public.create_order(p_items, p_idempotency_key, p_customer_name, p_customer_email,
    p_customer_phone, p_delivery_address, p_delivery_city, p_delivery_postal_code,
    p_delivery_note, p_confirmed_subtotal_minor, p_guest_access_hash);
  order_id := (order_result->>'id')::uuid;
  update public.orders set
    delivery_fee_minor = (quote->>'delivery_fee_minor')::bigint + (quote->>'cod_fee_minor')::bigint, district_code=p_district_code,district_name_snapshot=quote->>'district_name',shipment_weight_grams=(quote->>'shipment_weight_grams')::bigint,base_delivery_fee_minor=(quote->>'delivery_fee_minor')::bigint,cod_fee_minor=(quote->>'cod_fee_minor')::bigint,additional_delivery_review=(quote->>'additional_delivery_review')::boolean,
    discount_minor = (quote->>'discount_minor')::bigint,
    quote_hash = p_confirmed_quote_hash,
    channel = 'web', payment_method = p_payment_method,
    offer_id = nullif(quote->>'offer_id', '')::uuid,
    offer_name_snapshot = nullif(quote->>'offer_name', ''),
    offer_discount_basis_points = nullif(quote->>'offer_discount_basis_points', '')::integer
  where id = order_id;
  update public.order_items i set set_weight_grams_snapshot=p.average_set_weight_grams from public.product_variants v join public.products p on p.id=v.product_id where i.order_id=create_district_order.order_id and i.variant_id=v.id;
  return order_result || jsonb_build_object(
    'delivery_fee_minor', (quote->>'delivery_fee_minor')::bigint,
    'discount_minor', (quote->>'discount_minor')::bigint,
    'total_minor', (quote->>'total_minor')::bigint,
    'payment_method', p_payment_method
  );
end;
$function$;



create table public.delivery_rate_events(id uuid primary key default gen_random_uuid(),district_code text not null references public.delivery_districts(code),actor_id uuid references auth.users(id),previous_rate jsonb not null,new_rate jsonb not null,created_at timestamptz not null default now());
alter table public.delivery_rate_events enable row level security;
grant select on public.delivery_rate_events to authenticated;
create policy "owner reads delivery rate history" on public.delivery_rate_events for select to authenticated using((select public.has_admin_role(array['owner'])));
create function public.audit_delivery_rate() returns trigger language plpgsql security definer set search_path='' as $body$ begin
 if row(old.delivery_fee_minor,old.cod_fee_minor,old.included_weight_grams,old.cod_enabled,old.is_active) is distinct from row(new.delivery_fee_minor,new.cod_fee_minor,new.included_weight_grams,new.cod_enabled,new.is_active) then insert into public.delivery_rate_events(district_code,actor_id,previous_rate,new_rate) values(new.code,auth.uid(),to_jsonb(old),to_jsonb(new));end if;return new;end $body$;
create trigger delivery_rate_audit after update on public.delivery_districts for each row execute function public.audit_delivery_rate();
revoke all on function public.audit_delivery_rate() from public,anon,authenticated;
-- Existing total includes delivery + COD so legacy payment guards still freeze the entire amount.
create function public.guard_paid_delivery() returns trigger language plpgsql set search_path='' as $body$ begin
 if old.payment_status='paid' and new.delivery_fee_minor is distinct from old.delivery_fee_minor then raise exception 'Paid order charges cannot change' using errcode='23514';end if;return new;end $body$;
create trigger orders_paid_delivery_guard before update of delivery_fee_minor on public.orders for each row execute function public.guard_paid_delivery();
revoke all on function public.guard_paid_delivery() from public,anon,authenticated;
commit;
