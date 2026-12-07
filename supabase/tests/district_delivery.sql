-- UAT only: isolated synthetic records and district/settings edits roll back.
begin;
set local statement_timeout='45s';
insert into auth.users(id,aud,role,email) values('f7100000-0000-4000-8000-000000000001','authenticated','authenticated','district-qa@example.test'),('f7100000-0000-4000-8000-000000000002','authenticated','authenticated','district-qa-other@example.test');
insert into public.staff_members(user_id,role,is_active) values('f7100000-0000-4000-8000-000000000001','owner',true);
insert into public.products(id,slug,title,status,set_count,care_instructions,average_set_weight_grams,delivery_fee_minor) values('f7200000-0000-4000-8000-000000000001','district-qa-only','District QA only','published',2,'QA',100,99999),('f7200000-0000-4000-8000-000000000002','district-qa-only-b','District QA only B','published',2,'QA',200,99999);
insert into public.product_variants(id,product_id,sku,size_code,price_minor,stock_on_hand) values('f7300000-0000-4000-8000-000000000001','f7200000-0000-4000-8000-000000000001','DISTRICT-QA-A','QA',50000,99),('f7300000-0000-4000-8000-000000000002','f7200000-0000-4000-8000-000000000002','DISTRICT-QA-B','QA',50000,99);
update public.delivery_districts set is_active=true,cod_enabled=true,delivery_fee_minor=30000,cod_fee_minor=0,included_weight_grams=1000 where code='colombo';
update public.delivery_districts set is_active=true,cod_enabled=false,delivery_fee_minor=40000,cod_fee_minor=5000,included_weight_grams=500 where code='galle';
update public.store_settings set cod_enabled=true,cod_max_total_minor=null;
do $test$ declare q jsonb;begin
 update public.delivery_districts set cod_fee_minor=5000 where code='colombo';
 q:=public.quote_delivery_cart('[{"variant_id":"f7300000-0000-4000-8000-000000000001","quantity":3}]','colombo','cod');
 if (q->>'total_minor')::bigint<>185000 or (q->>'cod_fee_minor')::bigint<>5000 then raise exception 'COD fee must be once per order';end if;
 q:=public.quote_delivery_cart('[{"variant_id":"f7300000-0000-4000-8000-000000000001","quantity":3}]','colombo','card');
 if (q->>'total_minor')::bigint<>180000 or (q->>'cod_fee_minor')::bigint<>0 then raise exception 'Card charged COD fee';end if;
 update public.products set average_set_weight_grams=null where id='f7200000-0000-4000-8000-000000000001';
 if (public.quote_delivery_cart('[{"variant_id":"f7300000-0000-4000-8000-000000000001","quantity":1}]','colombo','cod')->>'delivery_fee_configured')::boolean then raise exception 'Missing product weight accepted';end if;
 update public.products set average_set_weight_grams=100 where id='f7200000-0000-4000-8000-000000000001';
 update public.delivery_districts set cod_fee_minor=0 where code='colombo';
end $test$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f7100000-0000-4000-8000-000000000001',true);
do $test$
declare items jsonb:='[{"variant_id":"f7300000-0000-4000-8000-000000000001","quantity":3},{"variant_id":"f7300000-0000-4000-8000-000000000002","quantity":3}]'; q jsonb; result jsonb; a uuid; o uuid;
begin
 perform public.save_customer_account_details('QA Profile','0771234567','','','');
 if (select full_name from public.customer_profiles where user_id=auth.uid())<>'QA Profile' then raise exception 'Profile save failed'; end if;
 a:=public.save_customer_address(null,'QA Home','QA Profile','0771234567','QA Street','QA City','colombo','',true);
 q:=public.quote_delivery_cart(items,'colombo','cod');
 if (q->>'shipment_weight_grams')::bigint<>900 or (q->>'delivery_fee_minor')::bigint<>30000 or (q->>'total_minor')::bigint<>330000 or (q->>'additional_delivery_review')::boolean then raise exception 'Once-per-order fee/weight failed: %',q; end if;
 if (public.quote_delivery_cart(items,'galle','cod')->>'cod_available')::boolean then raise exception 'District COD restriction failed'; end if;
 if (public.quote_delivery_cart(items,null,'cod')->>'delivery_fee_configured')::boolean then raise exception 'Missing district accepted'; end if;
 result:=public.create_district_order(items,'f7400000-0000-4000-8000-000000000001','QA Profile','','0771234567','QA Street','QA City','','',300000,q->>'quote_hash',null,'cod','colombo');
 o:=(result->>'id')::uuid;
 if (select total_minor from public.orders where id=o)<>330000 or (select shipment_weight_grams from public.orders where id=o)<>900 then raise exception 'Order snapshot incorrect'; end if;
 result:=public.create_district_order(items,'f7400000-0000-4000-8000-000000000001','QA Profile','','0771234567','QA Street','QA City','','',300000,q->>'quote_hash',null,'cod','colombo');
 if not(result->>'replayed')::boolean then raise exception 'Retry duplicated order'; end if;
 begin perform public.create_district_order(items,'f7400000-0000-4000-8000-000000000001','QA Profile','','0771234567','QA Street','QA City','','',300000,q->>'quote_hash',null,'cod','galle');raise exception 'District replay accepted';exception when unique_violation then null;end;
 -- Above included weight: normal base fee stays once; staff must resolve review.
 items:='[{"variant_id":"f7300000-0000-4000-8000-000000000002","quantity":6}]';q:=public.quote_delivery_cart(items,'colombo','cod');
 if not(q->>'additional_delivery_review')::boolean or (q->>'total_minor')::bigint<>330000 then raise exception 'Overweight quote failed'; end if;
 result:=public.create_district_order(items,'f7400000-0000-4000-8000-000000000002','QA Profile','','0771234567','QA Street','QA City','','',300000,q->>'quote_hash',null,'cod','colombo');o:=(result->>'id')::uuid;
 begin perform public.transition_order(o,'confirmed','QA');raise exception 'Unreviewed shipment confirmed';exception when check_violation then null;end;
 perform public.set_order_delivery_surcharge(o,10000,'QA weight review');
 if (select total_minor from public.orders where id=o)<>340000 or (select additional_delivery_review from public.orders where id=o) then raise exception 'Additional fee/review failed'; end if;
 perform public.transition_order(o,'confirmed','QA reviewed');
 perform set_config('request.jwt.claim.sub','f7100000-0000-4000-8000-000000000002',true);
 begin perform public.save_delivery_district('colombo',30000,0,1000,true,true,(select updated_at from public.delivery_districts where code='colombo'));raise exception 'Customer changed district rates';exception when insufficient_privilege then null;end;
 if exists(select 1 from public.customer_addresses where id=a) then raise exception 'Other customer address leaked'; end if;
 begin perform public.save_customer_address(a,'QA attack','Other','0771234567','Other','Other','colombo','',false);raise exception 'Other address editable';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role anon;
do $test$ begin
 if has_function_privilege('anon','public.create_order(jsonb,uuid,text,text,text,text,text,text,text,bigint,text)','execute') then raise exception 'Legacy checkout bypass';end if;
 if (public.quote_delivery_cart('[{"variant_id":"f7300000-0000-4000-8000-000000000001","quantity":1}]','colombo','cod')->>'total_minor')::bigint<>80000 then raise exception 'Anon quote failed';end if;
end $test$;
reset role;
select 'district_delivery_pass' as result;
rollback;
