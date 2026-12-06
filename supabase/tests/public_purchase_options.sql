-- Disposable local DB / explicitly approved synthetic UAT only, never live.
begin;
insert into public.products (id, slug, title, status, set_count, care_instructions, delivery_fee_minor)
values ('f6100000-0000-4000-8000-000000000001','qa-purchase-published','Synthetic purchase allowance QA','published',2,'Synthetic QA',0),
       ('f6100000-0000-4000-8000-000000000002','qa-purchase-draft','Synthetic hidden allowance QA','draft',2,'Synthetic QA',0),
       ('f6100000-0000-4000-8000-000000000003','qa-purchase-archived','Synthetic archived allowance QA','archived',2,'Synthetic QA',0);
insert into public.product_variants (id, product_id, sku, size_code, price_minor, stock_on_hand, reserved_quantity, is_active)
values ('f6200000-0000-4000-8000-000000000001','f6100000-0000-4000-8000-000000000001','QA-PURCHASE-A','2-2',125000,5,3,true),
       ('f6200000-0000-4000-8000-000000000002','f6100000-0000-4000-8000-000000000001','QA-PURCHASE-B','2-4',125000,200,0,true),
       ('f6200000-0000-4000-8000-000000000003','f6100000-0000-4000-8000-000000000001','QA-PURCHASE-C','2-6',125000,1,1,true),
       ('f6200000-0000-4000-8000-000000000004','f6100000-0000-4000-8000-000000000001','QA-PURCHASE-D','2-8',125000,5,0,false),
       ('f6200000-0000-4000-8000-000000000005','f6100000-0000-4000-8000-000000000002','QA-PURCHASE-E','2-2',125000,5,0,true),
       ('f6200000-0000-4000-8000-000000000006','f6100000-0000-4000-8000-000000000003','QA-PURCHASE-F','2-2',125000,5,0,true);
set local role anon;
do $test$
begin
  if (select count(*) from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000001')) <> 3 then raise exception 'Inactive variant exposed or active size missing'; end if;
  if (select purchase_limit from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000001') where size_code = '2-2') <> 2 then raise exception 'Reserved stock not subtracted'; end if;
  if (select purchase_limit from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000001') where size_code = '2-4') <> 99 then raise exception 'Private high stock count not capped'; end if;
  if (select purchase_limit from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000001') where size_code = '2-6') <> 0 then raise exception 'Sold out variant permits purchase'; end if;
  if exists(select 1 from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000002')) or exists(select 1 from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000003')) then raise exception 'Unpublished product exposed'; end if;
  if has_column_privilege('anon','public.product_variants','stock_on_hand','select') then raise exception 'Private inventory grant widened'; end if;
end;
$test$;
set local role authenticated;
do $test$
begin
  if exists(select 1 from public.get_public_purchase_options('f6100000-0000-4000-8000-000000000002')) then raise exception 'Signed-in draft visibility bypass'; end if;
end;
$test$;
reset role;
-- Reading options must leave inventory untouched.
do $test$
begin
  if (select stock_on_hand from public.product_variants where id='f6200000-0000-4000-8000-000000000001') <> 5 or (select reserved_quantity from public.product_variants where id='f6200000-0000-4000-8000-000000000001') <> 3 then raise exception 'Read changed inventory'; end if;
end;
$test$;
rollback;
