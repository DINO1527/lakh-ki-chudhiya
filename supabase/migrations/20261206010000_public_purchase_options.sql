-- Bounded purchase allowances, not private inventory records. No stock is reserved here.
begin;

create or replace function public.get_public_purchase_options(p_product_id uuid)
returns table (
  id uuid, size_code text, inner_diameter_mm numeric, price_minor bigint,
  purchase_limit integer
)
language sql
stable
security definer
set search_path = ''
as $function$
  select variant.id, variant.size_code, variant.inner_diameter_mm,
    variant.price_minor::bigint,
    least(99, greatest(0, variant.stock_on_hand - variant.reserved_quantity))::integer
  from public.product_variants variant
  join public.products product on product.id = variant.product_id
  where product.id = p_product_id and product.status = 'published'
    and variant.is_active
  order by variant.size_code nulls first, variant.id
  limit 100
$function$;

revoke all on function public.get_public_purchase_options(uuid) from public, anon, authenticated;
grant execute on function public.get_public_purchase_options(uuid) to anon, authenticated;
commit;
