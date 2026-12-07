begin;
alter table public.products add column average_set_weight_grams integer check (average_set_weight_grams between 1 and 1000000);
grant select (average_set_weight_grams) on public.products to anon,authenticated;
grant insert (average_set_weight_grams), update (average_set_weight_grams) on public.products to authenticated;
-- Legacy product fee columns remain only for compatibility with historical functions.
alter table public.products alter column delivery_fee_minor set default 0;
create table public.delivery_districts (
 code text primary key, name text not null unique,
 delivery_fee_minor integer check(delivery_fee_minor between 0 and 100000000),
 cod_fee_minor integer not null default 0 check(cod_fee_minor between 0 and 100000000),
 included_weight_grams integer check(included_weight_grams between 1 and 10000000),
 cod_enabled boolean not null default false, is_active boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.delivery_districts enable row level security;
grant select on public.delivery_districts to anon,authenticated;
create policy "district rates readable" on public.delivery_districts for select to anon,authenticated using(true);
insert into public.delivery_districts(code,name) values
('ampara','Ampara'),('anuradhapura','Anuradhapura'),('badulla','Badulla'),('batticaloa','Batticaloa'),('colombo','Colombo'),('galle','Galle'),('gampaha','Gampaha'),('hambantota','Hambantota'),('jaffna','Jaffna'),('kalutara','Kalutara'),('kandy','Kandy'),('kegalle','Kegalle'),('kilinochchi','Kilinochchi'),('kurunegala','Kurunegala'),('mannar','Mannar'),('matale','Matale'),('matara','Matara'),('monaragala','Monaragala'),('mullaitivu','Mullaitivu'),('nuwara-eliya','Nuwara Eliya'),('polonnaruwa','Polonnaruwa'),('puttalam','Puttalam'),('ratnapura','Ratnapura'),('trincomalee','Trincomalee'),('vavuniya','Vavuniya');
create function public.save_delivery_district(p_code text,p_delivery_fee_minor integer,p_cod_fee_minor integer,p_included_weight_grams integer,p_cod_enabled boolean,p_is_active boolean,p_expected_updated_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.has_admin_role(array['owner']) then raise exception 'Owner required' using errcode='42501'; end if;
 if p_delivery_fee_minor is null or p_delivery_fee_minor not between 0 and 100000000 or p_cod_fee_minor is null or p_cod_fee_minor not between 0 and 100000000 or p_included_weight_grams is null or p_included_weight_grams not between 1 and 10000000 or p_cod_enabled is null or p_is_active is null then raise exception 'Invalid district rate' using errcode='22023'; end if;
 update public.delivery_districts set delivery_fee_minor=p_delivery_fee_minor,cod_fee_minor=p_cod_fee_minor,included_weight_grams=p_included_weight_grams,cod_enabled=p_cod_enabled,is_active=p_is_active,updated_at=now() where code=p_code and updated_at=p_expected_updated_at;
 if not found then raise exception 'Rates changed; reload' using errcode='40001'; end if;
end $$;
revoke all on function public.save_delivery_district(text,integer,integer,integer,boolean,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.save_delivery_district(text,integer,integer,integer,boolean,boolean,timestamptz) to authenticated;

create table public.customer_addresses(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 label text not null default 'Home' check(length(btrim(label)) between 1 and 60),
 recipient_name text not null check(length(btrim(recipient_name)) between 1 and 120),
 phone text not null check(length(phone) between 5 and 40),
 address text not null check(length(btrim(address)) between 1 and 300),city text not null check(length(btrim(city)) between 1 and 100),
 district_code text references public.delivery_districts(code),postal_code text not null default '' check(length(postal_code)<=24),
 is_default boolean not null default false,updated_at timestamptz not null default now()
);
create index customer_addresses_user_idx on public.customer_addresses(user_id);
create unique index customer_addresses_default_idx on public.customer_addresses(user_id) where is_default;
alter table public.customer_addresses enable row level security;
create policy "customers own addresses" on public.customer_addresses for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,delete on public.customer_addresses to authenticated;
-- Writes use guarded RPC so there can be only one default and a bounded address book.
insert into public.customer_addresses(user_id,recipient_name,phone,address,city,postal_code,is_default)
select a.user_id,coalesce(nullif(p.full_name,''),'Customer'),coalesce(nullif(p.phone,''),'Update phone'),a.address,a.city,a.postal_code,true from public.customer_default_addresses a left join public.customer_profiles p using(user_id);
create function public.save_customer_address(p_id uuid,p_label text,p_recipient_name text,p_phone text,p_address text,p_city text,p_district_code text,p_postal_code text,p_is_default boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); result uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('addresses:'||actor::text,0));
 if length(btrim(coalesce(p_label,''))) not between 1 and 60 or length(btrim(coalesce(p_recipient_name,''))) not between 1 and 120 or length(btrim(coalesce(p_address,''))) not between 1 and 300 or length(btrim(coalesce(p_city,''))) not between 1 and 100 or length(coalesce(p_postal_code,''))>24 or coalesce(p_phone,'') !~ '^[+0-9(). -]{7,40}$' or not exists(select 1 from public.delivery_districts where code=p_district_code) or p_is_default is null then raise exception 'Invalid address' using errcode='22023'; end if;
 if p_id is not null and not exists(select 1 from public.customer_addresses where id=p_id and user_id=actor) then raise exception 'Address not found' using errcode='42501'; end if;
 if p_id is null and (select count(*) from public.customer_addresses where user_id=actor)>=10 then raise exception 'Maximum 10 addresses' using errcode='22023'; end if;
 if p_is_default or not exists(select 1 from public.customer_addresses where user_id=actor and is_default) then
 update public.customer_addresses set is_default=false where user_id=actor and is_default; p_is_default:=true;
 end if;
 insert into public.customer_addresses(id,user_id,label,recipient_name,phone,address,city,district_code,postal_code,is_default)
 values(coalesce(p_id,gen_random_uuid()),actor,btrim(p_label),btrim(p_recipient_name),btrim(p_phone),btrim(p_address),btrim(p_city),p_district_code,btrim(p_postal_code),p_is_default)
 on conflict(id) do update set label=excluded.label,recipient_name=excluded.recipient_name,phone=excluded.phone,address=excluded.address,city=excluded.city,district_code=excluded.district_code,postal_code=excluded.postal_code,is_default=excluded.is_default,updated_at=now() returning id into result;
 return result;
end $$;
revoke all on function public.save_customer_address(uuid,text,text,text,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.save_customer_address(uuid,text,text,text,text,text,text,text,boolean) to authenticated;
create or replace function public.save_customer_account_details(
  p_full_name text,
  p_phone text,
  p_delivery_address text,
  p_delivery_city text,
  p_delivery_postal_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := (select auth.uid());
  normalized_name text := pg_catalog.btrim(coalesce(p_full_name, ''));
  normalized_phone text := pg_catalog.btrim(coalesce(p_phone, ''));
  normalized_address text := pg_catalog.btrim(coalesce(p_delivery_address, ''));
  normalized_city text := pg_catalog.btrim(coalesce(p_delivery_city, ''));
  normalized_postal_code text := pg_catalog.btrim(coalesce(p_delivery_postal_code, ''));
begin
  if actor_id is null then
    raise exception 'Sign in to update account details' using errcode = '42501';
  end if;
  if pg_catalog.length(normalized_name) not between 1 and 120
    or pg_catalog.length(normalized_phone) > 40
    or pg_catalog.length(normalized_postal_code) > 24
    or ((normalized_address = '') <> (normalized_city = ''))
    or (normalized_address <> '' and pg_catalog.length(normalized_address) > 300)
    or (normalized_city <> '' and pg_catalog.length(normalized_city) > 100) then
    raise exception 'Account details or delivery address are invalid' using errcode = '22023';
  end if;

  insert into public.customer_profiles(user_id,full_name,phone) values(actor_id,normalized_name,normalized_phone) on conflict(user_id) do update set full_name=excluded.full_name,phone=excluded.phone;

  if normalized_address = '' then
    delete from public.customer_default_addresses where user_id = actor_id;
  else
    insert into public.customer_default_addresses (user_id, address, city, postal_code)
    values (actor_id, normalized_address, normalized_city, normalized_postal_code)
    on conflict (user_id) do update
      set address = excluded.address,
          city = excluded.city,
          postal_code = excluded.postal_code;
  end if;
end;
$function$;

create or replace function public.quote_cart_legacy(p_items jsonb)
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

revoke all on function public.quote_cart_legacy(jsonb) from public,anon,authenticated;
create function public.quote_delivery_cart(p_items jsonb,p_district_code text default null,p_payment_method text default 'cod')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q jsonb; rate public.delivery_districts%rowtype; weight bigint; weights_ready boolean; ready boolean; cod_ok boolean; cod_fee bigint:=0; total bigint;
begin
 if p_payment_method not in ('cod','card') or p_payment_method is null then raise exception 'Invalid method' using errcode='22023'; end if;
 q:=public.quote_cart_legacy(p_items);
 select sum(p.average_set_weight_grams::bigint*r.quantity),bool_and(p.average_set_weight_grams is not null) into weight,weights_ready
 from jsonb_to_recordset(p_items) r(variant_id uuid,quantity integer) join public.product_variants v on v.id=r.variant_id join public.products p on p.id=v.product_id;
 select * into rate from public.delivery_districts where code=p_district_code;
 ready:=coalesce(rate.is_active and rate.delivery_fee_minor is not null and rate.included_weight_grams is not null and weights_ready,false);
 cod_ok:=ready and rate.cod_enabled and coalesce((select cod_enabled from public.store_settings where singleton),false);
 if p_payment_method='cod' and cod_ok then cod_fee:=rate.cod_fee_minor; end if;
 total:=(q->>'subtotal_minor')::bigint-(q->>'discount_minor')::bigint+coalesce(rate.delivery_fee_minor,0)+cod_fee;
 cod_ok:=cod_ok and ((select cod_max_total_minor from public.store_settings where singleton) is null or total<=(select cod_max_total_minor from public.store_settings where singleton));
 q:=q||jsonb_build_object('district_code',p_district_code,'district_name',rate.name,'shipment_weight_grams',weight,'weight_configured',coalesce(weights_ready,false),'delivery_fee_minor',case when ready then rate.delivery_fee_minor else null end,'cod_fee_minor',cod_fee,'total_minor',case when ready then total else null end,'delivery_fee_configured',ready,'additional_delivery_review',ready and weight>rate.included_weight_grams,'included_weight_grams',rate.included_weight_grams,'cod_available',cod_ok,'payment_method',p_payment_method);
 return q||jsonb_build_object('quote_hash',md5((q-'quote_hash')::text));
end $$;
revoke all on function public.quote_delivery_cart(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.quote_delivery_cart(jsonb,text,text) to anon,authenticated;
create or replace function public.quote_cart(p_items jsonb) returns jsonb language sql stable security definer set search_path='' as $$ select public.quote_delivery_cart(p_items,null,'cod') $$;
alter table public.orders add column district_code text references public.delivery_districts(code),add column district_name_snapshot text,add column shipment_weight_grams bigint,add column base_delivery_fee_minor bigint,add column cod_fee_minor bigint not null default 0 check(cod_fee_minor>=0),add column additional_delivery_review boolean not null default false;
alter table public.order_items add column set_weight_grams_snapshot integer;
grant select(district_code,district_name_snapshot,shipment_weight_grams,base_delivery_fee_minor,cod_fee_minor,additional_delivery_review) on public.orders to authenticated;
grant select(set_weight_grams_snapshot) on public.order_items to authenticated;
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
  update public.order_items i set set_weight_grams_snapshot=p.average_set_weight_grams from public.product_variants v join public.products p on p.id=v.product_id where i.order_id=order_id and i.variant_id=v.id;
  return order_result || jsonb_build_object(
    'delivery_fee_minor', (quote->>'delivery_fee_minor')::bigint,
    'discount_minor', (quote->>'discount_minor')::bigint,
    'total_minor', (quote->>'total_minor')::bigint,
    'payment_method', p_payment_method
  );
end;
$function$;


revoke all on function public.create_district_order(jsonb,uuid,text,text,text,text,text,text,text,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_district_order(jsonb,uuid,text,text,text,text,text,text,text,bigint,text,text,text,text) to anon,authenticated;
revoke execute on function public.create_order_with_quote(jsonb,uuid,text,text,text,text,text,text,text,bigint,text,text,text) from anon,authenticated;
revoke execute on function public.create_order(jsonb,uuid,text,text,text,text,text,text,text,bigint,text) from anon,authenticated;
create function public.save_product_shipping_details(p_product_id uuid,p_title text,p_slug text,p_description text,p_material text,p_care_instructions text,p_set_count integer,p_average_set_weight_grams integer,p_reviews_enabled boolean,p_sort_order integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.has_admin_role(array['owner','staff']) then raise exception 'Staff required' using errcode='42501'; end if;
 if p_average_set_weight_grams is null or p_average_set_weight_grams not between 1 and 1000000 then raise exception 'Invalid set weight' using errcode='22023'; end if;
 if p_sort_order is not null then lock table public.products in share row exclusive mode; end if;
 perform public.save_product_details(p_product_id,p_title,p_slug,p_description,p_material,p_care_instructions,p_set_count,0,true,p_reviews_enabled,p_sort_order);
 update public.products set average_set_weight_grams=p_average_set_weight_grams where id=p_product_id and average_set_weight_grams is distinct from p_average_set_weight_grams;
end $$;
revoke all on function public.save_product_shipping_details(uuid,text,text,text,text,text,integer,integer,boolean,integer) from public,anon,authenticated;
grant execute on function public.save_product_shipping_details(uuid,text,text,text,text,text,integer,integer,boolean,integer) to authenticated;
drop policy "staff can manage products" on public.products;
create policy "staff can manage products"
  on public.products for all to authenticated
  using ((select public.has_admin_role(array['owner', 'staff'])))
  with check (
    (select public.has_admin_role(array['owner', 'staff']))
    and (
      status <> 'published'
      or (
        average_set_weight_grams is not null
        and set_count >= 2
        and length(trim(title)) > 0
        and length(trim(care_instructions)) > 0
        and exists (
          select 1 from public.product_variants v
          where v.product_id = public.products.id and v.is_active
        )
        and exists (
          select 1 from public.product_media m
          where m.product_id = public.products.id
            and m.media_type = 'image' and m.status = 'published'
        )
      )
    )
  );



create function public.set_order_delivery_surcharge(p_order_id uuid,p_extra_minor bigint,p_reason text) returns void language plpgsql security definer set search_path='' as $delivery$
declare o public.orders%rowtype;
begin
 if not public.has_admin_role(array['owner','staff']) then raise exception 'Staff required' using errcode='42501'; end if;
 select * into o from public.orders where id=p_order_id for update;
 if not found or o.base_delivery_fee_minor is null or p_extra_minor is null or p_extra_minor not between 0 and 100000000 or o.payment_status in ('paid','pending') then raise exception 'Cannot adjust delivery' using errcode='22023'; end if;
 perform public.set_order_delivery_fee(p_order_id,o.base_delivery_fee_minor+o.cod_fee_minor+p_extra_minor,p_reason);
 update public.orders set additional_delivery_review=false where id=p_order_id;
end $delivery$;
revoke all on function public.set_order_delivery_surcharge(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.set_order_delivery_surcharge(uuid,bigint,text) to authenticated;
create function public.guard_delivery_review() returns trigger language plpgsql set search_path='' as $delivery$ begin
 if new.additional_delivery_review and new.status in ('confirmed','processing','packed','dispatched','delivered') then raise exception 'Confirm the delivery surcharge before fulfilment' using errcode='23514'; end if; return new; end $delivery$;
create trigger orders_delivery_review before update of status on public.orders for each row execute function public.guard_delivery_review();
revoke all on function public.guard_delivery_review() from public,anon,authenticated;
commit;
