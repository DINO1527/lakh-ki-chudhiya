-- Private receipt table: callers only access it through the staff-checked RPC.
create table public.inventory_adjustment_requests (
  idempotency_key uuid primary key,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  quantity_delta integer not null check (quantity_delta <> 0),
  reason text not null check (length(trim(reason)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index inventory_adjustment_requests_variant_idx on public.inventory_adjustment_requests(variant_id);
create index inventory_adjustment_requests_actor_idx on public.inventory_adjustment_requests(actor_user_id);
alter table public.inventory_adjustment_requests enable row level security;
revoke all on public.inventory_adjustment_requests from public, anon, authenticated;

create or replace function public.adjust_inventory_once(
  p_variant_id uuid, p_quantity_delta integer, p_reason text, p_idempotency_key uuid
)
returns void language plpgsql security definer set search_path = ''
as $function$
declare
  receipt public.inventory_adjustment_requests%rowtype;
begin
  if not public.has_admin_role(array['owner', 'staff']) then
    raise exception 'Insufficient privilege' using errcode = '42501';
  end if;
  if p_idempotency_key is null or p_quantity_delta is null or p_quantity_delta = 0
    or length(trim(coalesce(p_reason, ''))) not between 1 and 500 then
    raise exception 'Invalid adjustment' using errcode = '22023';
  end if;
  -- The receipt insert serializes retries even if a key is reused for another SKU.
  insert into public.inventory_adjustment_requests(idempotency_key, variant_id, actor_user_id, quantity_delta, reason)
  values(p_idempotency_key, p_variant_id, (select auth.uid()), p_quantity_delta, trim(p_reason))
  on conflict (idempotency_key) do nothing;
  if not found then
    select * into receipt from public.inventory_adjustment_requests where idempotency_key = p_idempotency_key;
    if receipt.variant_id is distinct from p_variant_id
      or receipt.actor_user_id is distinct from (select auth.uid())
      or receipt.quantity_delta is distinct from p_quantity_delta or receipt.reason is distinct from trim(p_reason) then
      raise exception 'Adjustment key reused with different data' using errcode = '23505';
    end if;
    return;
  end if;
  perform public.adjust_inventory(p_variant_id, p_quantity_delta, p_reason);
  -- Receipt, row lock, stock update and audit movement commit or roll back together.
end;
$function$;
revoke all on function public.adjust_inventory_once(uuid, integer, text, uuid) from public, anon;
grant execute on function public.adjust_inventory_once(uuid, integer, text, uuid) to authenticated;
