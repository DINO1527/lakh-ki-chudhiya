-- One staff action may complete preparation steps, in the same transaction as dispatch.
-- Delivery always requires an explicit action after dispatch. Payment is independent.
create or replace function public.advance_admin_order(
  p_order_id uuid, p_expected_status text, p_next_status text, p_reason text
)
returns text language plpgsql security definer set search_path = ''
as $function$
declare
  current_status text;
  stages text[] := array['pending_confirmation', 'confirmed', 'processing', 'packed', 'dispatched', 'delivered'];
  start_index integer;
  end_index integer;
  step_index integer;
begin
  if not public.has_admin_role(array['owner', 'staff']) then
    raise exception 'Insufficient privilege' using errcode = '42501';
  end if;
  if p_next_status is null or p_expected_status is null
    or length(trim(coalesce(p_reason, ''))) not between 1 and 500 then
    raise exception 'Invalid order action' using errcode = '22023';
  end if;
  select status into current_status from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  -- Retrying a completed action must not reserve or consume stock again.
  if current_status = p_next_status then return current_status; end if;
  if current_status <> p_expected_status then
    raise exception 'Order changed; refresh before retrying' using errcode = '40001';
  end if;
  if p_next_status = 'cancelled' then
    return public.transition_order(p_order_id, p_next_status, p_reason);
  end if;
  start_index := array_position(stages, current_status);
  end_index := array_position(stages, p_next_status);
  if start_index is null or end_index is null or end_index <= start_index
    or (end_index = 6 and start_index <> 5)
    or (start_index = 1 and end_index <> 2) then
    raise exception 'Invalid order action' using errcode = '22023';
  end if;
  for step_index in (start_index + 1)..end_index loop
    perform public.transition_order(p_order_id, stages[step_index], p_reason);
  end loop;
  return p_next_status;
end;
$function$;
revoke all on function public.advance_admin_order(uuid, text, text, text) from public, anon;
grant execute on function public.advance_admin_order(uuid, text, text, text) to authenticated;
