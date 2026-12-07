-- UAT regression: execute draft creation as authenticated staff, not postgres.
-- The transaction rolls back every fixture.
begin;
set local statement_timeout = '30s';
insert into auth.users(id,aud,role,email) values
 ('f9100000-0000-4000-8000-000000000001','authenticated','authenticated','policy-customer@example.test');
select set_config('request.jwt.claim.sub','73b916e4-4a8e-4fb5-a13d-2032b4b55e8a',true);
set local role authenticated;
insert into public.products(slug,title,set_count,average_set_weight_grams,delivery_fee_minor,sort_order)
select 'qa-rollback-policy-create','QA rollback policy create',2,100,0,coalesce(max(sort_order),-1)+1 from public.products;
do $$ begin
 if not exists(select 1 from public.products where slug='qa-rollback-policy-create') then raise exception 'Staff draft missing'; end if;
 if (select private.product_is_publishable(id,0,set_count,title,care_instructions) from public.products where slug='qa-rollback-policy-create') then raise exception 'Incomplete draft passed publication helper'; end if;
 begin
  update public.products set status='published' where slug='qa-rollback-policy-create';
  raise exception 'Incomplete publication accepted';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000001',true);
do $$ begin
 begin
  insert into public.products(slug,title,set_count,average_set_weight_grams,delivery_fee_minor,sort_order) values('qa-forbidden-create','QA forbidden',2,100,0,99999);
  raise exception 'Customer created product';
 exception when insufficient_privilege then null;
 end;
end $$;
set local role anon;
do $$ begin
 if exists(select 1 from public.products where slug='qa-rollback-policy-create') then raise exception 'Draft leaked to anon'; end if;
end $$;
rollback;
