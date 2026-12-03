-- Disposable local database / explicitly approved synthetic UAT only. Never live.
begin;
do $test$
declare
  o uuid := gen_random_uuid();
  ref text := 'UAT-CARD-' || substr(o::text, 1, 8);
  result jsonb;
  attempt uuid;
  events_before integer;
begin
  if has_function_privilege('anon', 'public.begin_card_payment(text,uuid,text,text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.apply_card_payment_notification(uuid,text,bigint,text,integer,text,text)', 'execute')
    or has_table_privilege('anon', 'public.card_payment_attempts', 'select')
    or has_table_privilege('authenticated', 'public.card_payment_attempts', 'insert') then
    raise exception 'Payment privileges are too broad';
  end if;
  begin
    perform public.save_payment_settings(null, true, false, null, now());
    raise exception 'Non-owner settings write accepted';
  exception when insufficient_privilege then null; end;
  update public.store_settings set cod_enabled = true, whatsapp_number = null, card_enabled = true;
  insert into public.orders(id, reference, idempotency_key, idempotency_fingerprint,
    guest_access_hash, guest_access_expires_at, customer_name, customer_email, customer_phone,
    delivery_address, delivery_city, subtotal_minor, delivery_fee_minor, payment_method, channel)
  values(o, ref, gen_random_uuid(), repeat('a',32), repeat('b',64), now()+interval '1 hour',
    'Synthetic Card Test', 'synthetic@example.test', '+94000000000', '1 Fixture Lane', 'Colombo', 10001, 0, 'card', 'web');
  begin
    perform public.begin_card_payment(ref, null, repeat('c',64), 'sandbox', '1234567');
    raise exception 'Wrong guest access accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.begin_card_payment(ref, null, repeat('b',64), 'sandbox', '1234567');
    raise exception 'Payment accepted before confirmation';
  exception when invalid_parameter_value then null; end;
  update public.orders set status = 'confirmed' where id = o;
  result := public.begin_card_payment(ref, null, repeat('b',64), 'sandbox', '1234567');
  attempt := (result->>'attempt_id')::uuid;
  if (result->>'total_minor')::bigint <> 10001 then raise exception 'Wrong payment total'; end if;
  begin
    perform public.begin_card_payment(ref, null, repeat('b',64), 'sandbox', '1234567');
    raise exception 'Duplicate charge attempt accepted';
  exception when invalid_parameter_value or unique_violation then null; end;
  begin
    update public.orders set delivery_fee_minor = 100 where id = o;
    raise exception 'Pending payment total changed';
  exception when check_violation then null; end;
  begin
    update public.orders set status = 'cancelled' where id = o;
    raise exception 'Pending payment cancellation accepted';
  exception when check_violation then null; end;
  begin
    update public.orders set status = 'dispatched' where id = o;
    raise exception 'Unpaid card dispatch accepted';
  exception when check_violation then null; end;
  begin
    perform public.apply_card_payment_notification(attempt, 'TEST-1', 1, 'LKR', 2, 'sandbox', '1234567');
    raise exception 'Wrong amount accepted';
  exception when invalid_parameter_value then null; end;
  perform public.apply_card_payment_notification(attempt, 'TEST-1', 10001, 'LKR', 2, 'sandbox', '1234567');
  if (select payment_status from public.orders where id = o) <> 'paid' then raise exception 'Verified payment not recorded'; end if;
  select count(*) into events_before from public.order_events where order_id = o;
  perform public.apply_card_payment_notification(attempt, 'TEST-1', 10001, 'LKR', 2, 'sandbox', '1234567');
  perform public.apply_card_payment_notification(attempt, 'TEST-1', 10001, 'LKR', -2, 'sandbox', '1234567');
  if (select payment_status from public.orders where id = o) <> 'paid'
    or (select count(*) from public.order_events where order_id = o) <> events_before then
    raise exception 'Callback replay duplicated or downgraded payment';
  end if;
  perform public.apply_card_payment_notification(attempt, 'TEST-1', 10001, 'LKR', -3, 'sandbox', '1234567');
  if (select state from public.card_payment_attempts where id = attempt) <> 'review' then raise exception 'Chargeback not flagged'; end if;
  begin
    update public.orders set status = 'dispatched' where id = o;
    raise exception 'Disputed card payment dispatched';
  exception when check_violation then null; end;
end;
$test$;
rollback;
