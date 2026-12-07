-- MANUAL UAT ONLY: random test weights to unblock checkout delivery checks.
-- These are not measured product weights and must never be applied to live.
-- Safe to rerun: only the exact reviewed UAT product IDs with NULL weights change.
begin;
set local statement_timeout = '30s';

do $guard$
begin
  if not exists (
    select 1 from auth.users
    where id = '73b916e4-4a8e-4fb5-a13d-2032b4b55e8a'
      and email = 'uat.admin@example.com'
  ) then
    raise exception 'Expected synthetic UAT owner missing; refusing placeholder weights';
  end if;
  if not exists (
    select 1 from public.products
    where id = 'dd6052fa-6ede-4816-9a26-696c3419a3b7'
      and slug = 'qa-only-ui-checkout-verification-do-not-sell'
  ) then
    raise exception 'Expected UAT checkout QA product missing; refusing placeholder weights';
  end if;
end
$guard$;

with placeholders(id, weight_grams) as (
  values
    ('b2f33e8b-9002-4372-a2e9-7231f2bc507c'::uuid, 185),
    ('df1a553a-a9b6-46f6-898e-50a8e41a76ee'::uuid, 245),
    ('74412800-e96a-421f-a861-928fd4af1f6b'::uuid, 315),
    ('50ede13f-87a1-4e9c-98bf-962751b20ed1'::uuid, 160),
    ('848ae3d3-2986-4598-9117-afc0b85becb4'::uuid, 285),
    ('600a2c9c-3468-42e7-9bf4-888d850a26b4'::uuid, 220),
    ('ef13645c-f708-469e-afa1-f15705bf2316'::uuid, 335),
    ('9a478611-63c2-4fe1-90f3-055e9797dd7b'::uuid, 195)
)
update public.products as p
set average_set_weight_grams = x.weight_grams
from placeholders as x
where p.id = x.id
  and p.status = 'published'
  and p.average_set_weight_grams is null;

select id, title, average_set_weight_grams
from public.products
where id in (
  'b2f33e8b-9002-4372-a2e9-7231f2bc507c',
  'df1a553a-a9b6-46f6-898e-50a8e41a76ee',
  '74412800-e96a-421f-a861-928fd4af1f6b',
  '50ede13f-87a1-4e9c-98bf-962751b20ed1',
  '848ae3d3-2986-4598-9117-afc0b85becb4',
  '600a2c9c-3468-42e7-9bf4-888d850a26b4',
  'ef13645c-f708-469e-afa1-f15705bf2316',
  '9a478611-63c2-4fe1-90f3-055e9797dd7b'
)
order by title;
commit;
