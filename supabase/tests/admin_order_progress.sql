-- Local/disposable Supabase or approved UAT only. Requires the synthetic catalogue fixture.
-- Never run against live. Every fixture and mutation rolls back.
begin;
do $test$
<<admin_order_progress>>
declare
  staff_id uuid;
  variant_id uuid;
  order_id uuid := gen_random_uuid();
  line_id uuid := gen_random_uuid();
  stock_before integer;
  reserved_before integer;
  receipt_key uuid := gen_random_uuid();
  return_key uuid := gen_random_uuid();
  event_count integer;
begin
  if has_function_privilege('anon', 'public.advance_admin_order(uuid,text,text,text)', 'execute')
    or has_function_privilege('anon', 'public.adjust_inventory_once(uuid,integer,text,uuid)', 'execute')
    or has_table_privilege('authenticated', 'public.inventory_adjustment_requests', 'select') then
    raise exception 'Admin RPC or receipt grants are too broad';
  end if;
  begin
    perform public.advance_admin_order(order_id, 'pending_confirmation', 'confirmed', 'Unauthorized');
    raise exception 'Unauthenticated action accepted';
  exception when insufficient_privilege then null;
  end;
  select user_id into staff_id from public.staff_members where is_active and role = 'owner' limit 1;
  if staff_id is null then raise exception 'Approved test staff fixture required'; end if;
  perform set_config('request.jwt.claim.sub', staff_id::text, true);
  select variant.id, variant.stock_on_hand, variant.reserved_quantity
    into variant_id, stock_before, reserved_before
  from public.product_variants variant join public.products product on product.id = variant.product_id
  where product.slug = 'uat-sample-bangle-not-for-sale' and variant.sku = 'UAT-SAMPLE-S'
  for update of variant;
  if variant_id is null then raise exception 'Synthetic catalogue fixture required'; end if;
  -- Make the test independent of how many synthetic sets are already reserved.
  update public.product_variants set stock_on_hand = reserved_quantity + 5 where id = variant_id;
  stock_before := reserved_before + 5;
  perform public.adjust_inventory_once(variant_id, 2, 'Retry fixture', receipt_key);
  perform public.adjust_inventory_once(variant_id, 2, 'Retry fixture', receipt_key);
  if (select stock_on_hand from public.product_variants where id = variant_id) <> stock_before + 2 then
    raise exception 'Stock adjustment replay changed stock twice';
  end if;
  begin
    perform public.adjust_inventory_once(variant_id, 3, 'Retry fixture', receipt_key);
    raise exception 'Changed retry payload accepted';
  exception when unique_violation then null;
  end;
  stock_before := stock_before + 2;
  insert into public.orders(id, reference, idempotency_key, idempotency_fingerprint,
    guest_access_hash, guest_access_expires_at, customer_name, customer_phone,
    delivery_address, delivery_city, subtotal_minor, delivery_fee_minor)
  values(order_id, 'UAT-PROGRESS-' || order_id::text, gen_random_uuid(), repeat('a',32),
    repeat('b',64), now() + interval '1 hour', 'Synthetic Progress Test', '+94000000000',
    '1 Synthetic Lane', 'Colombo', 100, 0);
  insert into public.order_items(id, order_id, variant_id, product_title, sku, variant_label, unit_price_minor, quantity)
  values(line_id, order_id, variant_id, 'Synthetic Progress Test', 'UAT-SAMPLE-S', 'Test', 100, 1);
  begin
    perform public.advance_admin_order(order_id, 'confirmed', 'dispatched', 'Stale fixture');
    raise exception 'Stale action accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.advance_admin_order(order_id, 'pending_confirmation', 'delivered', 'Invalid jump');
    raise exception 'Delivery skipped actual dispatch';
  exception when invalid_parameter_value then null;
  end;
  perform public.advance_admin_order(order_id, 'pending_confirmation', 'confirmed', 'Reserve fixture');
  if (select reserved_quantity from public.product_variants where id = variant_id) <> reserved_before + 1
    or (select stock_on_hand from public.product_variants where id = variant_id) <> stock_before then
    raise exception 'Confirmation did not reserve exactly once';
  end if;
  perform public.advance_admin_order(order_id, 'confirmed', 'dispatched', 'Parcel handed over');
  select count(*) into event_count from public.order_events where order_events.order_id = admin_order_progress.order_id;
  perform public.advance_admin_order(order_id, 'confirmed', 'dispatched', 'Parcel handed over');
  if (select stock_on_hand from public.product_variants where id = variant_id) <> stock_before - 1
    or (select reserved_quantity from public.product_variants where id = variant_id) <> reserved_before then
    raise exception 'Dispatch or dispatch replay changed stock incorrectly';
  end if;
  if (select count(*) from public.order_events where order_events.order_id = admin_order_progress.order_id) <> event_count then
    raise exception 'Dispatch replay duplicated events';
  end if;
  if (select payment_status from public.orders where id = order_id) <> 'unpaid' then
    raise exception 'Fulfilment fabricated payment';
  end if;
  perform public.advance_admin_order(order_id, 'dispatched', 'delivered', 'Delivery verified');
  perform public.record_return_inspection(line_id, return_key, 1, 0, 0, 'Sellable return fixture');
  perform public.record_return_inspection(line_id, return_key, 1, 0, 0, 'Sellable return fixture');
  if (select stock_on_hand from public.product_variants where id = variant_id) <> stock_before then
    raise exception 'Return replay restored stock twice';
  end if;
end;
$test$;
rollback;
