-- DISPOSABLE LOCAL DATABASE ONLY. Empty catalogue/orders required. Never hosted UAT/live.
begin;
set local statement_timeout='60s';
do $test$ begin
 if exists(select 1 from public.products) or exists(select 1 from public.orders) then raise exception 'Requires empty disposable local DB'; end if;
end; $test$;
insert into auth.users(id,aud,role,email)
select md5('query-qa-user-'||n)::uuid,'authenticated','authenticated','query-qa-'||n||'@example.test' from generate_series(0,33)n;
insert into public.staff_members(user_id,role,is_active) values(md5('query-qa-user-33')::uuid,'owner',true);
insert into public.products(id,slug,title,set_count,care_instructions,delivery_fee_minor,status,sort_order,updated_at)
select ('f6300000-0000-4000-8000-00000000000'||n)::uuid,'qa-query-product-'||n,'Query QA product '||n,2,'Synthetic',0,'published',n-1,'2000-01-01'::timestamptz from generate_series(1,3)n;
insert into public.product_variants(id,product_id,sku,size_code,price_minor,stock_on_hand) values
('f6400000-0000-4000-8000-000000000001','f6300000-0000-4000-8000-000000000001','QUERY-QA-A','2-2',125000,10),
('f6400000-0000-4000-8000-000000000002','f6300000-0000-4000-8000-000000000001','QUERY-QA-B','2-4',125000,10),
('f6400000-0000-4000-8000-000000000003','f6300000-0000-4000-8000-000000000002','QUERY-QA-C','2-2',125000,0),
('f6400000-0000-4000-8000-000000000004','f6300000-0000-4000-8000-000000000003','QUERY-QA-D','2-2',125000,3);
do $test$
declare a text; b text; c text; stamp timestamptz; customer_a uuid:=md5('query-qa-user-0')::uuid; customer_b uuid:=md5('query-qa-user-1')::uuid;
begin
 perform set_config('request.jwt.claim.sub',customer_b::text,true);
 perform public.replace_customer_cart('[{"variant_id":"f6400000-0000-4000-8000-000000000001","quantity":5}]');
 perform set_config('request.jwt.claim.sub',customer_a::text,true);
 perform public.replace_customer_cart('[{"variant_id":"f6400000-0000-4000-8000-000000000001","quantity":1},{"variant_id":"f6400000-0000-4000-8000-000000000002","quantity":2}]');
 select ctid::text into a from public.cart_items where user_id=customer_a and variant_id='f6400000-0000-4000-8000-000000000001';
 select ctid::text,updated_at into b,stamp from public.cart_items where user_id=customer_a and variant_id='f6400000-0000-4000-8000-000000000002';
 perform public.replace_customer_cart('[{"variant_id":"f6400000-0000-4000-8000-000000000002","quantity":2},{"variant_id":"f6400000-0000-4000-8000-000000000001","quantity":1}]');
 if (select ctid::text from public.cart_items where user_id=customer_a and variant_id='f6400000-0000-4000-8000-000000000001') is distinct from a then raise exception 'Identical cart rewrote row'; end if;
 perform public.replace_customer_cart('[{"variant_id":"f6400000-0000-4000-8000-000000000001","quantity":3},{"variant_id":"f6400000-0000-4000-8000-000000000002","quantity":2}]');
 if (select ctid::text from public.cart_items where user_id=customer_a and variant_id='f6400000-0000-4000-8000-000000000002') is distinct from b or (select updated_at from public.cart_items where user_id=customer_a and variant_id='f6400000-0000-4000-8000-000000000002') is distinct from stamp then raise exception 'Unchanged cart line rewritten'; end if;
 perform public.replace_customer_cart('[]');
 if exists(select 1 from public.cart_items where user_id=customer_a) or (select quantity from public.cart_items where user_id=customer_b)<>5 then raise exception 'Cross-account cart mutation'; end if;
 begin perform public.get_admin_customer_page(1); raise exception 'Customer read staff report'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',md5('query-qa-user-33')::uuid::text,true);
 select ctid::text into a from public.products where sort_order=0;
 select ctid::text into b from public.products where sort_order=1;
 select ctid::text into c from public.products where sort_order=2;
 perform public.save_product_details('f6300000-0000-4000-8000-000000000001','Query QA product 1','qa-query-product-1','','','Synthetic',2,0,false,true,null);
 if (select ctid::text from public.products where id='f6300000-0000-4000-8000-000000000001') is distinct from a then raise exception 'No-op product save rewrote row'; end if;
 perform public.save_product_details('f6300000-0000-4000-8000-000000000001','Edited QA product','qa-query-product-1','','','Synthetic',2,0,false,true,null);
 if (select ctid::text from public.products where id='f6300000-0000-4000-8000-000000000002') is distinct from b or (select ctid::text from public.products where id='f6300000-0000-4000-8000-000000000003') is distinct from c then raise exception 'Details save touched unrelated rows'; end if;
 perform public.move_product_display_order('f6300000-0000-4000-8000-000000000001',1);
 if (select sort_order from public.products where id='f6300000-0000-4000-8000-000000000001')<>1 or (select sort_order from public.products where id='f6300000-0000-4000-8000-000000000002')<>0 or (select ctid::text from public.products where id='f6300000-0000-4000-8000-000000000003') is distinct from c then raise exception 'Move touched incorrect rows'; end if;
 select ctid::text into a from public.products where id='f6300000-0000-4000-8000-000000000001';
 perform public.move_product_display_order('f6300000-0000-4000-8000-000000000001',1);
 if (select ctid::text from public.products where id='f6300000-0000-4000-8000-000000000001') is distinct from a then raise exception 'Unchanged move rewrote row'; end if;
 begin perform public.save_product_details('f6300000-0000-4000-8000-000000000001','Must roll back','qa-query-product-1','','','Synthetic',2,0,false,true,999); raise exception 'Invalid move accepted'; exception when invalid_parameter_value then null; end;
 if (select title from public.products where id='f6300000-0000-4000-8000-000000000001')<>'Edited QA product' then raise exception 'Failed move partially saved details'; end if;
end; $test$;
-- Exceed both former transfer caps with synthetic immutable order/review fixtures.
insert into public.orders(id,reference,customer_id,idempotency_key,idempotency_fingerprint,customer_name,customer_phone,delivery_address,delivery_city,subtotal_minor,delivery_fee_minor,payment_method,channel,created_at)
select md5('query-qa-order-'||n)::uuid,'QUERY-QA-'||n,md5('query-qa-user-'||(case when n<=6001 then 0 else n-6001 end))::uuid,md5('query-qa-key-'||n)::uuid,md5('query-qa-fingerprint-'||n),'Synthetic customer','00000','Synthetic address','Synthetic city',125000,0,'cod','web','2000-01-01'::timestamptz+n*interval '1 second' from generate_series(1,6032)n;
insert into public.order_items(id,order_id,variant_id,product_title,sku,variant_label,unit_price_minor,quantity)
select md5('query-qa-item-'||n)::uuid,md5('query-qa-order-'||n)::uuid,'f6400000-0000-4000-8000-000000000001','Synthetic','QUERY-QA-A','2-2',125000,1 from generate_series(1,6002)n;
insert into public.product_reviews(order_item_id,order_id,product_id,user_id,rating,comment,status,moderated_by,moderated_at)
select md5('query-qa-item-'||n)::uuid,md5('query-qa-order-'||n)::uuid,'f6300000-0000-4000-8000-000000000001',md5('query-qa-user-0')::uuid,4,'Synthetic rollback-only review','approved',md5('query-qa-user-33')::uuid,now() from generate_series(1,6001)n;
insert into public.product_reviews(order_item_id,order_id,product_id,user_id,rating,comment) values(md5('query-qa-item-6002')::uuid,md5('query-qa-order-6002')::uuid,'f6300000-0000-4000-8000-000000000001',md5('query-qa-user-1')::uuid,1,'Synthetic pending review');
do $test$ declare page jsonb; summary record; begin
 page:=public.get_admin_customer_page(100000);
 if (page->>'total')::integer<>32 or (page->>'page')::integer<>2 or jsonb_array_length(page->'customers')<>2 then raise exception 'Customer pagination incomplete'; end if;
 if not exists(select 1 from jsonb_array_elements(page->'customers') customer where customer->>'userId'=md5('query-qa-user-0')::uuid::text and (customer->>'orderCount')::integer=6001) then raise exception 'Customer count truncated'; end if;
 select * into summary from public.get_public_review_summaries(array['f6300000-0000-4000-8000-000000000001'::uuid]);
 if summary.review_count<>6001 or summary.average_rating<>4 then raise exception 'Rating count truncated or includes pending review'; end if;
end; $test$;
insert into public.product_media(id,product_id,storage_path,alt_text,status,sort_order) values
('f6500000-0000-4000-8000-000000000001','f6300000-0000-4000-8000-000000000001','products/f6300000-0000-4000-8000-000000000001/f6500000-0000-4000-8000-000000000001.webp','Synthetic first cover','published',0),
('f6500000-0000-4000-8000-000000000002','f6300000-0000-4000-8000-000000000001','products/f6300000-0000-4000-8000-000000000001/f6500000-0000-4000-8000-000000000002.webp','Synthetic second photo','published',1),
('f6500000-0000-4000-8000-000000000003','f6300000-0000-4000-8000-000000000001','products/f6300000-0000-4000-8000-000000000001/f6500000-0000-4000-8000-000000000003.webp','Synthetic draft photo','draft',-1);
set local role anon;
do $test$ begin
 if (select count(*) from public.get_public_product_covers(array['f6300000-0000-4000-8000-000000000001'::uuid]))<>1 or
    (select id from public.get_public_product_covers(array['f6300000-0000-4000-8000-000000000001'::uuid]))<>'f6500000-0000-4000-8000-000000000001'::uuid then raise exception 'Cover selection is nondeterministic or includes draft'; end if;
 begin perform public.get_admin_customer_page(1); raise exception 'Anonymous customer report access'; exception when insufficient_privilege then null; end;
 if exists(select 1 from public.get_related_product_ids('f6300000-0000-4000-8000-000000000001') where product_id<>'f6300000-0000-4000-8000-000000000003') or (select count(*) from public.get_related_product_ids('f6300000-0000-4000-8000-000000000001'))<>1 then raise exception 'Unavailable/duplicate related product'; end if;
end; $test$;
reset role;
update public.products set reviews_enabled=false where id='f6300000-0000-4000-8000-000000000001';
do $test$ begin
 if exists(select 1 from public.get_public_review_summaries(array['f6300000-0000-4000-8000-000000000001'::uuid])) then raise exception 'Disabled reviews leaked'; end if;
end; $test$;
update public.products set status='draft' where id='f6300000-0000-4000-8000-000000000001';
do $test$ begin
 if exists(select 1 from public.get_public_product_covers(array['f6300000-0000-4000-8000-000000000001'::uuid])) then raise exception 'Staff cover read leaked draft parent'; end if;
end; $test$;
rollback;
