-- Preserve unchanged rows and aggregate complete totals.
begin;

create or replace function public.replace_customer_cart(p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_user_id uuid := (select auth.uid());
  item_count integer;
begin
  if current_user_id is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' then
    raise exception 'Cart must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 20 then
    raise exception 'Cart must contain no more than 20 variants' using errcode = '22023';
  end if;

  select count(*) into item_count
  from jsonb_to_recordset(p_items) as requested(variant_id uuid, quantity integer);
  if item_count <> jsonb_array_length(p_items)
    or exists (
      select 1
      from jsonb_to_recordset(p_items) as requested(variant_id uuid, quantity integer)
      where requested.variant_id is null or requested.quantity is null
        or requested.quantity not between 1 and 99
    )
    or (select count(distinct requested.variant_id)
        from jsonb_to_recordset(p_items) as requested(variant_id uuid, quantity integer)) <> item_count then
    raise exception 'Cart contains invalid or duplicate variants' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as requested(variant_id uuid, quantity integer)
    left join public.product_variants as variant on variant.id = requested.variant_id
    left join public.products as product on product.id = variant.product_id
    where variant.id is null or not variant.is_active or product.status <> 'published'
  ) then
    raise exception 'Cart contains an unavailable variant' using errcode = 'P0002';
  end if;

  -- Serialize complete snapshots per customer, without locking other carts.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('customer-cart:' || current_user_id::text, 0));
  delete from public.cart_items as item
  where item.user_id = current_user_id and not exists (
    select 1 from jsonb_to_recordset(p_items) as requested(variant_id uuid, quantity integer)
    where requested.variant_id = item.variant_id
  );
  insert into public.cart_items as existing (user_id, variant_id, quantity)
  select current_user_id, requested.variant_id, requested.quantity
  from jsonb_to_recordset(p_items) as requested(variant_id uuid, quantity integer)
  where true
  on conflict (user_id, variant_id) do update set quantity = excluded.quantity
  where existing.quantity is distinct from excluded.quantity;

  return coalesce((
    select jsonb_agg(jsonb_build_object('variant_id', item.variant_id, 'quantity', item.quantity)
      order by item.variant_id)
    from public.cart_items as item
    where item.user_id = current_user_id
  ), '[]'::jsonb);
end;
$function$;


create or replace function public.move_product_display_order(
  p_product_id uuid,
  p_sort_order integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  ordered_ids uuid[];
  current_position integer;
  product_count integer;
begin
  if not public.has_admin_role(array['owner', 'staff']) then
    raise exception 'Insufficient privilege' using errcode = '42501';
  end if;
  if p_product_id is null or p_sort_order is null or p_sort_order < 0 then
    raise exception 'Choose a valid product position' using errcode = '22023';
  end if;

  lock table public.products in share row exclusive mode;
  select array_agg(product.id order by product.sort_order, product.title, product.id)
    into ordered_ids
  from public.products product;
  product_count := coalesce(cardinality(ordered_ids), 0);
  current_position := array_position(ordered_ids, p_product_id) - 1;

  if current_position is null then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;
  if p_sort_order >= product_count then
    raise exception 'Choose a position from 0 to %', product_count - 1 using errcode = '22023';
  end if;

  if current_position = p_sort_order then return; end if;

  with ranked as (
    select product.id,
      row_number() over (order by product.sort_order, product.title, product.id) - 1 as position
    from public.products product
  )
  , positions as (
    select ranked.id, (case
    when ranked.id = p_product_id then p_sort_order
    when ranked.position between least(current_position, p_sort_order)
      and greatest(current_position, p_sort_order)
      then ranked.position + case when p_sort_order < current_position then 1 else -1 end
    else ranked.position
  end)::integer as next_position from ranked
  )
  update public.products as product set sort_order = positions.next_position
  from positions where product.id = positions.id
    and product.sort_order is distinct from positions.next_position;
end;
$function$;


create or replace function public.get_public_review_summaries(p_product_ids uuid[])
returns table (product_id uuid, average_rating numeric, review_count bigint)
language sql stable security definer set search_path = ''
as $function$
  select product.id, coalesce(round(avg(review.rating)::numeric, 1), 0), count(review.id)
  from public.products product
  left join public.product_reviews review on review.product_id = product.id and review.status = 'approved'
  where cardinality(p_product_ids) between 1 and 50 and product.id = any(p_product_ids)
    and product.status = 'published' and product.reviews_enabled
  group by product.id
$function$;
revoke all on function public.get_public_review_summaries(uuid[]) from public, anon, authenticated;
grant execute on function public.get_public_review_summaries(uuid[]) to anon, authenticated;

create or replace function public.get_admin_customer_page(p_page integer default 1)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $function$
declare result jsonb;
begin
  if not public.has_admin_role(array['owner','staff']) then
    raise exception 'Insufficient privilege' using errcode = '42501';
  end if;
  if p_page is null or p_page not between 1 and 100000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  with ranked as (
    select customer_id, customer_name, customer_email, customer_phone, reference, status, created_at, id,
      count(*) over (partition by customer_id) as order_count,
      row_number() over (partition by customer_id order by created_at desc, id desc) as position
    from public.orders where customer_id is not null
  ), latest as (select * from ranked where position = 1),
  totals as (select count(*) as total from latest),
  paging as (select total, least(p_page, greatest(1, ceil(total / 30.0)::integer)) as page from totals),
  selected as (
    select * from latest order by created_at desc, id desc, customer_id
    limit 30 offset (select (page - 1) * 30 from paging)
  )
  select jsonb_build_object('total', paging.total, 'page', paging.page, 'customers', coalesce((
    select jsonb_agg(jsonb_build_object(
      'userId', customer_id, 'name', customer_name, 'email', customer_email, 'phone', customer_phone,
      'orderCount', order_count, 'lastOrderReference', reference, 'lastOrderStatus', status, 'lastOrderAt', created_at
    ) order by created_at desc, id desc, customer_id) from selected
  ), '[]'::jsonb)) into result from paging;
  return result;
end;
$function$;
revoke all on function public.get_admin_customer_page(integer) from public, anon, authenticated;
grant execute on function public.get_admin_customer_page(integer) to authenticated;

create or replace function public.get_related_product_ids(p_product_id uuid, p_collection_id uuid default null)
returns table (product_id uuid)
language sql stable security invoker set search_path = ''
as $function$
  select product.id from public.products product
  where product.id <> p_product_id and product.status = 'published'
    and exists(select 1 from public.product_variants variant where variant.product_id = product.id and variant.is_available)
    and (p_collection_id is null or exists (
      select 1 from public.product_collections link join public.collections collection on collection.id = link.collection_id
      where link.product_id = product.id and collection.id = p_collection_id and collection.status = 'published'
    ))
  order by product.sort_order, product.title, product.id limit 4
$function$;
revoke all on function public.get_related_product_ids(uuid,uuid) from public, anon, authenticated;
grant execute on function public.get_related_product_ids(uuid,uuid) to anon, authenticated;

-- Details and an optional requested move succeed or fail in one transaction.
create or replace function public.save_product_details(
  p_product_id uuid, p_title text, p_slug text, p_description text, p_material text,
  p_care_instructions text, p_set_count integer, p_delivery_fee_minor integer,
  p_cod_enabled boolean, p_reviews_enabled boolean, p_sort_order integer
)
returns void language plpgsql security definer set search_path = ''
as $function$
begin
  if not public.has_admin_role(array['owner','staff']) then raise exception 'Insufficient privilege' using errcode='42501'; end if;
  if p_title is null or btrim(p_title)='' or length(p_title)>160
    or p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug)>160
    or p_description is null or length(p_description)>8000
    or p_material is null or length(p_material)>160
    or p_care_instructions is null or length(p_care_instructions)>2000
    or p_set_count is null or p_set_count not between 2 and 32
    or p_delivery_fee_minor < 0 or p_cod_enabled is null or p_reviews_enabled is null
    or (p_sort_order is not null and p_sort_order not between 0 and 100000) then
    raise exception 'Invalid product details' using errcode='22023';
  end if;
  -- Match the reorder lock order before touching any individual row.
  -- Normal details-only saves do not take a catalogue-wide lock.
  if p_sort_order is not null then lock table public.products in share row exclusive mode; end if;
  perform 1 from public.products where id=p_product_id for update;
  if not found then raise exception 'Product not found' using errcode='P0002'; end if;
  update public.products as product set title=p_title, slug=p_slug, description=p_description,
    material=p_material, care_instructions=p_care_instructions, set_count=p_set_count,
    delivery_fee_minor=p_delivery_fee_minor, cod_enabled=p_cod_enabled, reviews_enabled=p_reviews_enabled
  where product.id=p_product_id and
    row(product.title,product.slug,product.description,product.material,product.care_instructions,product.set_count,
      product.delivery_fee_minor,product.cod_enabled,product.reviews_enabled)
    is distinct from row(p_title,p_slug,p_description,p_material,p_care_instructions,p_set_count,
      p_delivery_fee_minor,p_cod_enabled,p_reviews_enabled);
  if p_sort_order is not null then perform public.move_product_display_order(p_product_id,p_sort_order); end if;
end;
$function$;
revoke all on function public.save_product_details(uuid,text,text,text,text,text,integer,integer,boolean,boolean,integer) from public,anon,authenticated;
grant execute on function public.save_product_details(uuid,text,text,text,text,text,integer,integer,boolean,boolean,integer) to authenticated;

-- One deterministic published cover per requested published product.
create or replace function public.get_public_product_covers(p_product_ids uuid[])
returns table (id uuid, product_id uuid, storage_path text, alt_text text, sort_order integer)
language sql stable security invoker set search_path = ''
as $function$
  select cover.id, product.id, cover.storage_path, cover.alt_text, cover.sort_order
  from public.products product
  cross join lateral (
    select media.id, media.storage_path, media.alt_text, media.sort_order
    from public.product_media media
    where media.product_id=product.id and media.status='published' and media.media_type='image'
    order by media.sort_order, media.id limit 1
  ) cover
  where cardinality(p_product_ids) between 1 and 50
    and product.id=any(p_product_ids) and product.status='published'
  order by product.id
$function$;
revoke all on function public.get_public_product_covers(uuid[]) from public,anon,authenticated;
grant execute on function public.get_public_product_covers(uuid[]) to anon,authenticated;
commit;
