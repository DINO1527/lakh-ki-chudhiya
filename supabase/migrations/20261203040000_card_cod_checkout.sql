-- Owner-requested card/COD checkout. No credentials, hosted writes or fake payments.
alter table public.store_settings drop constraint store_settings_check;
alter table public.store_settings
  add column card_enabled boolean not null default false,
  add column cod_max_total_minor bigint check (cod_max_total_minor is null or cod_max_total_minor > 0);
grant select (singleton, card_enabled, cod_max_total_minor) on public.store_settings to anon, authenticated;

alter table public.orders drop constraint orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check check (payment_method in ('manual', 'cod', 'card'));
alter table public.orders drop constraint orders_channel_check;
alter table public.orders add constraint orders_channel_check check (channel in ('whatsapp', 'web'));

-- Retain immutable historical manual orders, but never create another manual checkout.
drop function public.save_commerce_settings(text, boolean);
create function public.save_payment_settings(
  p_whatsapp_number text, p_cod_enabled boolean, p_card_enabled boolean,
  p_cod_max_total_minor bigint, p_expected_updated_at timestamptz
)
returns void language plpgsql security definer set search_path = ''
as $function$
begin
  if not public.has_admin_role(array['owner']) then raise exception 'Owner permission required' using errcode = '42501'; end if;
  if p_cod_enabled is null or p_card_enabled is null or p_expected_updated_at is null
    or (p_whatsapp_number is not null and p_whatsapp_number !~ '^[1-9][0-9]{7,14}$')
    or (p_cod_max_total_minor is not null and p_cod_max_total_minor not between 1 and 99999999999) then
    raise exception 'Invalid checkout settings' using errcode = '22023';
  end if;
  update public.store_settings set whatsapp_number = p_whatsapp_number,
    cod_enabled = p_cod_enabled, card_enabled = p_card_enabled, cod_max_total_minor = p_cod_max_total_minor
    where singleton and updated_at = p_expected_updated_at;
  if not found then raise exception 'Settings changed; reload before saving' using errcode = '40001'; end if;
end;
$function$;
revoke all on function public.save_payment_settings(text, boolean, boolean, bigint, timestamptz) from public, anon;
grant execute on function public.save_payment_settings(text, boolean, boolean, bigint, timestamptz) to authenticated;

create table public.card_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'LKR' check (currency = 'LKR'),
  mode text not null check (mode in ('sandbox', 'live')),
  merchant_id text not null check (merchant_id ~ '^[0-9]{5,12}$'),
  state text not null default 'pending' check (state in ('pending', 'paid', 'failed', 'cancelled', 'review')),
  provider_payment_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index card_attempts_order_idx on public.card_payment_attempts(order_id, created_at desc);
create unique index card_attempts_one_active_idx on public.card_payment_attempts(order_id)
  where state = 'pending';
alter table public.card_payment_attempts enable row level security;
revoke all on public.card_payment_attempts from public, anon, authenticated;
grant select on public.card_payment_attempts to authenticated;
create policy "staff can inspect card attempts" on public.card_payment_attempts for select to authenticated
  using ((select public.has_admin_role(array['owner', 'staff'])));

-- Both RPCs are backend-only. The API verifies identity / signed callback first.
create function public.begin_card_payment(
  p_reference text, p_customer_id uuid, p_guest_access_hash text, p_mode text, p_merchant_id text
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare o public.orders%rowtype; attempt_id uuid;
begin
  select * into o from public.orders where reference = p_reference for update;
  if not found or not (
    (o.customer_id is not null and o.customer_id = p_customer_id)
    or (o.customer_id is null and p_guest_access_hash is not null
      and o.guest_access_hash = p_guest_access_hash and o.guest_access_expires_at > now())
  ) then raise exception 'Order access denied' using errcode = '42501'; end if;
  perform 1 from public.store_settings where singleton and card_enabled for share;
  if not found then raise exception 'Card payments disabled' using errcode = '22023'; end if;
  if o.payment_method <> 'card' or o.status not in ('confirmed', 'processing', 'packed')
    or o.payment_status not in ('unpaid', 'failed') or o.total_minor is null or o.total_minor <= 0
    or o.customer_email = '' then
    raise exception 'Order is not ready for card payment' using errcode = '22023';
  end if;
  if exists (select 1 from public.card_payment_attempts where order_id = o.id and state in ('pending', 'paid', 'review')) then
    raise exception 'Payment is awaiting verification; do not charge again' using errcode = '23505';
  end if;
  insert into public.card_payment_attempts(order_id, amount_minor, mode, merchant_id)
    values(o.id, o.total_minor, p_mode, p_merchant_id) returning id into attempt_id;
  update public.orders set payment_status = 'pending' where id = o.id;
  return jsonb_build_object('attempt_id', attempt_id, 'reference', o.reference, 'total_minor', o.total_minor,
    'customer_name', o.customer_name, 'customer_email', o.customer_email, 'customer_phone', o.customer_phone,
    'delivery_address', o.delivery_address, 'delivery_city', o.delivery_city);
end;
$function$;

create function public.apply_card_payment_notification(
  p_attempt_id uuid, p_payment_id text, p_amount_minor bigint, p_currency text,
  p_status_code integer, p_mode text, p_merchant_id text
)
returns void language plpgsql security definer set search_path = ''
as $function$
declare a public.card_payment_attempts%rowtype; o public.orders%rowtype; order_id_value uuid; next_state text;
begin
  -- Always order -> attempt, matching checkout/administration lock ordering.
  select order_id into order_id_value from public.card_payment_attempts where id = p_attempt_id;
  select * into o from public.orders where id = order_id_value for update;
  select * into a from public.card_payment_attempts where id = p_attempt_id for update;
  if not found or a.amount_minor is distinct from p_amount_minor or a.currency is distinct from p_currency
    or a.mode is distinct from p_mode or a.merchant_id is distinct from p_merchant_id
    or p_payment_id is null or p_payment_id !~ '^[a-zA-Z0-9_-]{1,100}$'
    or p_status_code is null or p_status_code not in (2, 0, -1, -2, -3)
    or (a.provider_payment_id is not null and a.provider_payment_id <> p_payment_id) then
    raise exception 'Payment notification mismatch' using errcode = '22023';
  end if;
  -- A verified success must never be downgraded by a delayed pending/failure event.
  if a.state in ('paid', 'review') and p_status_code <> -3 then return; end if;
  next_state := case p_status_code when 2 then 'paid' when 0 then 'pending'
    when -1 then 'cancelled' when -2 then 'failed' else 'review' end;
  if a.state = next_state and a.provider_payment_id = p_payment_id then return; end if;
  if a.state in ('failed', 'cancelled') and p_status_code = 0 then return; end if;
  -- A late success after a retry or a changed/cancelled/refunded order needs reconciliation.
  if p_status_code = 2 and (o.total_minor is distinct from a.amount_minor
    or o.status not in ('confirmed', 'processing', 'packed') or o.payment_status in ('paid', 'refunded')
    or exists (select 1 from public.card_payment_attempts where order_id = o.id and id <> a.id
      and state in ('pending', 'paid', 'review'))) then next_state := 'review'; end if;
  -- Leave only one blocking attempt; all conflicting successes become review records.
  if next_state = 'review' then
    update public.card_payment_attempts set state = 'failed', updated_at = now()
      where order_id = o.id and id <> a.id and state = 'pending';
  end if;
  update public.card_payment_attempts set state = next_state, provider_payment_id = p_payment_id,
    updated_at = now() where id = a.id;
  if next_state = 'paid' then update public.orders set payment_status = 'paid' where id = o.id;
  elsif next_state = 'review' and o.payment_status <> 'refunded' then update public.orders set payment_status = 'pending' where id = o.id;
  elsif next_state in ('failed', 'cancelled') and o.payment_status not in ('paid', 'refunded')
    and not exists (select 1 from public.card_payment_attempts where order_id = o.id and state in ('pending', 'paid', 'review')) then
    update public.orders set payment_status = 'failed' where id = o.id;
  end if;
  insert into public.order_events(order_id, event_type, reason)
    values(o.id, 'payment_recorded', 'PayHere verified notification: ' || next_state || '; payment ' || p_payment_id);
end;
$function$;
revoke all on function public.begin_card_payment(text, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.apply_card_payment_notification(uuid, text, bigint, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.begin_card_payment(text, uuid, text, text, text) to service_role;
grant execute on function public.apply_card_payment_notification(uuid, text, bigint, text, integer, text, text) to service_role;

-- Payment in flight freezes price/cancellation. Cards cannot dispatch unpaid.
create function public.guard_card_order() returns trigger language plpgsql set search_path = ''
as $function$
begin
  if old.payment_method = 'card' then
    if (new.status = 'cancelled' or new.delivery_fee_minor is distinct from old.delivery_fee_minor)
      and exists(select 1 from public.card_payment_attempts where order_id = old.id and state in ('pending', 'review')) then
      raise exception 'Resolve the pending card payment before changing this order' using errcode = '23514';
    end if;
    if new.status in ('dispatched', 'delivered') and new.payment_status <> 'paid' then
      raise exception 'Verified card payment is required before dispatch' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$function$;
create trigger orders_guard_card before update of status, delivery_fee_minor on public.orders
  for each row execute function public.guard_card_order();
revoke all on function public.guard_card_order() from public, anon, authenticated;


create or replace function public.quote_cart(p_items jsonb)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $function$
declare
  requested_count integer;
  matched_count integer;
  v_subtotal bigint;
  v_discount bigint := 0;
  v_delivery bigint;
  v_stock_ok boolean;
  v_delivery_ready boolean;
  v_cod_allowed boolean := false;
  v_whatsapp text;
  v_offer_id uuid;
  v_offer_name text;
  v_offer_bps integer;
  v_offer_eligible_subtotal bigint;
  v_quote_hash text;
  v_items jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Cart must contain between 1 and 20 selected sizes' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Cart must contain between 1 and 20 selected sizes' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer)
    where r.variant_id is null or r.quantity is null or r.quantity not between 1 and 99
  ) or exists (
    select r.variant_id from jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer)
    group by r.variant_id having count(*) > 1
  ) then
    raise exception 'Cart sizes or set quantities are invalid or repeated' using errcode = '22023';
  end if;
  select count(*) into requested_count
  from jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer);
  select count(*) into matched_count
  from jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer)
  join public.product_variants variant on variant.id = r.variant_id
  join public.products product on product.id = variant.product_id
  where variant.is_active and product.status = 'published';
  if matched_count <> requested_count then
    raise exception 'A selected size is no longer published' using errcode = 'P0002';
  end if;

  with requested as (
    select r.variant_id, r.quantity
    from jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer)
  )
  select sum(variant.price_minor::bigint * r.quantity), max(product.delivery_fee_minor::bigint),
    bool_and(variant.stock_on_hand - variant.reserved_quantity >= r.quantity),
    bool_and(product.delivery_fee_minor is not null),
    jsonb_agg(jsonb_build_object(
      'variant_id', variant.id, 'product_id', product.id, 'product_title', product.title,
      'variant_label', coalesce(nullif(variant.size_code, ''), 'Standard'), 'sku', variant.sku,
      'set_count', product.set_count, 'unit_price_minor', variant.price_minor, 'quantity', r.quantity,
      'line_total_minor', variant.price_minor::bigint * r.quantity,
      'quantity_available', variant.stock_on_hand - variant.reserved_quantity >= r.quantity
    ) order by product.title, variant.size_code, variant.sku)
  into v_subtotal, v_delivery, v_stock_ok, v_delivery_ready, v_items
  from requested r
  join public.product_variants variant on variant.id = r.variant_id
  join public.products product on product.id = variant.product_id;

  select settings.whatsapp_number, settings.cod_enabled and coalesce(bool_and(product.cod_enabled), false)
  into v_whatsapp, v_cod_allowed
  from public.store_settings settings
  cross join jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer)
  join public.product_variants variant on variant.id = r.variant_id
  join public.products product on product.id = variant.product_id
  where settings.singleton
  group by settings.whatsapp_number, settings.cod_enabled;

  select offer.id, offer.name, offer.discount_basis_points, eligible.subtotal_minor
  into v_offer_id, v_offer_name, v_offer_bps, v_offer_eligible_subtotal
  from public.offers offer
  cross join lateral (
    select sum(variant.price_minor::bigint * r.quantity) as subtotal_minor,
      sum(r.quantity)::integer as set_quantity
    from jsonb_to_recordset(p_items) as r(variant_id uuid, quantity integer)
    join public.product_variants variant on variant.id = r.variant_id
    join public.products product on product.id = variant.product_id
    where (offer.target_type = 'product' and product.id = offer.target_product_id)
      or (offer.target_type = 'collection' and exists (
        select 1 from public.product_collections link
        join public.collections collection on collection.id = link.collection_id
        where link.product_id = product.id and link.collection_id = offer.target_collection_id
          and collection.status = 'published'
      ))
  ) eligible
  where offer.is_enabled and (offer.starts_at is null or offer.starts_at <= now())
    and (offer.ends_at is null or offer.ends_at > now())
    and eligible.set_quantity >= offer.minimum_sets
  order by (eligible.subtotal_minor * offer.discount_basis_points) / 10000 desc,
    offer.created_at asc, offer.id asc
  limit 1;
  if v_offer_id is not null then
    v_discount := (v_offer_eligible_subtotal * v_offer_bps) / 10000;
  end if;

  v_quote_hash := md5(jsonb_build_object(
    'items', coalesce(v_items, '[]'::jsonb), 'subtotal_minor', coalesce(v_subtotal, 0),
    'discount_minor', v_discount, 'delivery_fee_minor', coalesce(v_delivery, 0),
    'delivery_fee_configured', coalesce(v_delivery_ready, false),
    'offer_id', v_offer_id, 'offer_name', v_offer_name, 'offer_bps', v_offer_bps,
    'cod_allowed', coalesce(v_cod_allowed, false)
  )::text);
  return jsonb_build_object(
    'items', coalesce(v_items, '[]'::jsonb), 'subtotal_minor', coalesce(v_subtotal, 0),
    'discount_minor', v_discount, 'delivery_fee_minor', coalesce(v_delivery, 0),
    'total_minor', coalesce(v_subtotal, 0) - v_discount + coalesce(v_delivery, 0),
    'offer_id', v_offer_id, 'offer_name', v_offer_name,
    'offer_discount_basis_points', v_offer_bps,
    'all_available', coalesce(v_stock_ok, false), 'stock_available', coalesce(v_stock_ok, false),
    'delivery_fee_configured', coalesce(v_delivery_ready, false),
    'cod_available', coalesce(v_cod_allowed, false) and ((select cod_max_total_minor from public.store_settings where singleton) is null or coalesce(v_subtotal, 0) - v_discount + coalesce(v_delivery, 0) <= (select cod_max_total_minor from public.store_settings where singleton)), 'whatsapp_configured', v_whatsapp is not null,
    'card_enabled', coalesce((select card_enabled from public.store_settings where singleton), false), 'online_payment_available', false, 'quote_hash', v_quote_hash
  );
end;
$function$;

create or replace function public.create_order_with_quote(
  p_items jsonb, p_idempotency_key uuid, p_customer_name text, p_customer_email text,
  p_customer_phone text, p_delivery_address text, p_delivery_city text,
  p_delivery_postal_code text, p_delivery_note text, p_confirmed_subtotal_minor bigint,
  p_confirmed_quote_hash text, p_guest_access_hash text default null,
  p_payment_method text default 'cod'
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
    if current_order.payment_method <> p_payment_method or current_order.quote_hash is distinct from p_confirmed_quote_hash then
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
  quote := public.quote_cart(p_items);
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
    delivery_fee_minor = (quote->>'delivery_fee_minor')::bigint,
    discount_minor = (quote->>'discount_minor')::bigint,
    quote_hash = p_confirmed_quote_hash,
    channel = 'web', payment_method = p_payment_method,
    offer_id = nullif(quote->>'offer_id', '')::uuid,
    offer_name_snapshot = nullif(quote->>'offer_name', ''),
    offer_discount_basis_points = nullif(quote->>'offer_discount_basis_points', '')::integer
  where id = order_id;
  return order_result || jsonb_build_object(
    'delivery_fee_minor', (quote->>'delivery_fee_minor')::bigint,
    'discount_minor', (quote->>'discount_minor')::bigint,
    'total_minor', (quote->>'total_minor')::bigint,
    'payment_method', p_payment_method
  );
end;
$function$;

create or replace function public.record_order_payment(p_order_id uuid, p_amount_minor bigint, p_reference text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare current_order public.orders%rowtype; ref text := trim(coalesce(p_reference, ''));
begin
  if not public.has_admin_role(array['owner', 'staff']) then raise exception 'Insufficient privilege' using errcode = '42501'; end if;
  if length(ref) not between 1 and 200 then raise exception 'Enter a payment note or reference' using errcode = '22023'; end if;
  select * into current_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.payment_method = 'card' then raise exception 'Card payments require a verified gateway notification' using errcode = '42501'; end if;
  if current_order.total_minor is null or p_amount_minor is distinct from current_order.total_minor then
    raise exception 'The recorded amount must match the confirmed order total' using errcode = '23514';
  end if;
  if current_order.payment_status = 'paid' then return; end if;
  if current_order.payment_status = 'refunded' or current_order.status in ('cancelled', 'pending_confirmation') then
    raise exception 'This order cannot accept a payment record' using errcode = '22023';
  end if;
  update public.orders set payment_status = 'paid' where id = p_order_id;
  insert into public.order_events(order_id, actor_user_id, event_type, reason)
    values (p_order_id, (select auth.uid()), 'payment_recorded', ref);
end;
$function$;


-- Owner reconciliation is an attestation of provider-confirmed NON-payment only.
-- It cannot mark a card paid. A delayed success still reaches signature verification.
create function public.close_uncharged_card_attempt(p_attempt_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare a public.card_payment_attempts%rowtype; o public.orders%rowtype; oid uuid;
begin
  if not public.has_admin_role(array['owner']) then raise exception 'Owner permission required' using errcode = '42501'; end if;
  if length(trim(coalesce(p_reason, ''))) not between 1 and 400 then raise exception 'Provider verification reference required' using errcode = '22023'; end if;
  select order_id into oid from public.card_payment_attempts where id = p_attempt_id;
  select * into o from public.orders where id = oid for update;
  select * into a from public.card_payment_attempts where id = p_attempt_id for update;
  if not found then raise exception 'Payment attempt missing' using errcode = 'P0002'; end if;
  if a.state = 'cancelled' then return; end if;
  if a.state <> 'pending' or a.created_at > now() - interval '30 minutes' or o.payment_status in ('paid', 'refunded') then
    raise exception 'Only pending attempts older than 30 minutes can be closed after provider verification' using errcode = '22023';
  end if;
  update public.card_payment_attempts set state = 'cancelled', updated_at = now() where id = a.id;
  update public.orders set payment_status = 'failed' where id = o.id;
  insert into public.order_events(order_id, actor_user_id, event_type, reason)
    values(o.id, (select auth.uid()), 'payment_recorded', 'Owner verified no charge: ' || trim(p_reason));
end;
$function$;
revoke all on function public.close_uncharged_card_attempt(uuid, text) from public, anon;
grant execute on function public.close_uncharged_card_attempt(uuid, text) to authenticated;
