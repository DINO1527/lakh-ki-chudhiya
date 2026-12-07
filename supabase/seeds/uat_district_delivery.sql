-- MANUAL UAT ONLY. Synthetic, non-fulfillable samples for the owner's delivery checks.
-- Never run in live. Requires all district-delivery migrations and copied QA image objects.
begin;
set local statement_timeout='45s';
do $guard$ begin
 if not exists(select 1 from auth.users where id='73b916e4-4a8e-4fb5-a13d-2032b4b55e8a' and email='uat.admin@example.com') then raise exception 'Expected synthetic UAT owner missing; refusing seed';end if;
 if (select count(*) from storage.objects where bucket_id='product-media' and name in ('products/f8100000-0000-4000-8000-000000000001/qa-cover.jpg','products/f8100000-0000-4000-8000-000000000001/qa-angle-2.jpg','products/f8100000-0000-4000-8000-000000000002/qa-cover.jpg'))<>3 then raise exception 'Copy all three QA photo objects before seed';end if;
end $guard$;
insert into public.products(id,slug,title,description,material,care_instructions,set_count,average_set_weight_grams,delivery_fee_minor,cod_enabled,status,sort_order)
values('f8100000-0000-4000-8000-000000000001','qa-only-delivery-x','QA ONLY — Delivery Sample X — NOT FOR SALE','Synthetic UAT delivery sample. LKR 500 per COMPLETE SET, average packed weight 100 g. Reuses existing UAT product photography solely for QA. DO NOT FULFIL.','QA fixture','QA fixture only',2,100,0,true,'draft',(select coalesce(max(sort_order),-1)+1 from public.products))
on conflict(id) do nothing;
insert into public.products(id,slug,title,description,material,care_instructions,set_count,average_set_weight_grams,delivery_fee_minor,cod_enabled,status,sort_order)
values('f8100000-0000-4000-8000-000000000002','qa-only-delivery-y','QA ONLY — Delivery Sample Y — NOT FOR SALE','Synthetic UAT delivery sample. LKR 500 per COMPLETE SET, average packed weight 200 g. Reuses existing UAT product photography solely for QA. DO NOT FULFIL.','QA fixture','QA fixture only',2,200,0,true,'draft',(select coalesce(max(sort_order),-1)+1 from public.products))
on conflict(id) do nothing;
insert into public.product_variants(id,product_id,sku,size_code,price_minor,stock_on_hand,is_active)
values('f8200000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000001','QA-DELIVERY-X-24','2-4',50000,50,true),
('f8200000-0000-4000-8000-000000000002','f8100000-0000-4000-8000-000000000001','QA-DELIVERY-X-26','2-6',50000,0,true),
('f8200000-0000-4000-8000-000000000003','f8100000-0000-4000-8000-000000000002','QA-DELIVERY-Y-24','2-4',50000,50,true)
on conflict(id) do nothing;
insert into public.product_media(id,product_id,storage_path,alt_text,media_type,status,sort_order)
values('f8300000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000001','products/f8100000-0000-4000-8000-000000000001/qa-cover.jpg','QA ONLY sample — reused UAT Aesthetic bangles photograph, first angle','image','published',0),
('f8300000-0000-4000-8000-000000000002','f8100000-0000-4000-8000-000000000001','products/f8100000-0000-4000-8000-000000000001/qa-angle-2.jpg','QA ONLY sample — reused UAT Aesthetic bangles photograph, second angle','image','published',1),
('f8300000-0000-4000-8000-000000000003','f8100000-0000-4000-8000-000000000002','products/f8100000-0000-4000-8000-000000000002/qa-cover.jpg','QA ONLY sample — reused UAT Aesthetic bangles photograph','image','published',0)
on conflict(id) do nothing;
update public.products set status='published',published_at=coalesce(published_at,now()) where id in ('f8100000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000002') and status='draft';
-- Explicit sample courier rates, not approved commercial prices. Retain only in UAT.
select set_config('request.jwt.claim.sub','73b916e4-4a8e-4fb5-a13d-2032b4b55e8a',true);
select public.save_delivery_district('colombo',30000,0,1000,true,true,(select updated_at from public.delivery_districts where code='colombo'));
select public.save_delivery_district('gampaha',35000,5000,750,true,true,(select updated_at from public.delivery_districts where code='gampaha'));
select public.save_delivery_district('galle',40000,0,500,false,true,(select updated_at from public.delivery_districts where code='galle'));
insert into public.customer_addresses(id,user_id,label,recipient_name,phone,address,city,district_code,postal_code,is_default)
values('f8400000-0000-4000-8000-000000000001','73b916e4-4a8e-4fb5-a13d-2032b4b55e8a','QA ONLY — Colombo','QA ONLY — DO NOT DELIVER','0000000000','QA ONLY — Fictional Street 1','QA Colombo','colombo','',false),
('f8400000-0000-4000-8000-000000000002','73b916e4-4a8e-4fb5-a13d-2032b4b55e8a','QA ONLY — Gampaha','QA ONLY — DO NOT DELIVER','0000000000','QA ONLY — Fictional Street 2','QA Gampaha','gampaha','',false)
on conflict(id) do nothing;
do $samples$
declare items jsonb; q jsonb; result jsonb;
begin
 items:='[{"variant_id":"f8200000-0000-4000-8000-000000000001","quantity":3},{"variant_id":"f8200000-0000-4000-8000-000000000003","quantity":3}]';
 if not exists(select 1 from public.orders where idempotency_key='f8500000-0000-4000-8000-000000000001') then
 q:=public.quote_delivery_cart(items,'colombo','cod');
 result:=public.create_district_order(items,'f8500000-0000-4000-8000-000000000001','QA ONLY — DO NOT FULFIL','','0000000000','QA ONLY — Fictional Street 1','QA Colombo','','QA ONLY — normal weight demonstration. DO NOT FULFIL.',300000,q->>'quote_hash',null,'cod','colombo');
 end if;
 items:='[{"variant_id":"f8200000-0000-4000-8000-000000000003","quantity":6}]';
 if not exists(select 1 from public.orders where idempotency_key='f8500000-0000-4000-8000-000000000002') then
 q:=public.quote_delivery_cart(items,'colombo','cod');
 result:=public.create_district_order(items,'f8500000-0000-4000-8000-000000000002','QA ONLY — DO NOT FULFIL','','0000000000','QA ONLY — Fictional Street 1','QA Colombo','','QA ONLY — overweight review demonstration. DO NOT FULFIL.',300000,q->>'quote_hash',null,'cod','colombo');
 end if;
end $samples$;
select jsonb_build_object('sample_products',2,'sample_addresses',2,'sample_order_references',(select jsonb_agg(reference order by reference) from public.orders where idempotency_key in ('f8500000-0000-4000-8000-000000000001','f8500000-0000-4000-8000-000000000002'))) as seeded;
commit;
