-- Restore nonrecursive publication checks while retaining packed-set weight.
begin;
drop policy "staff can manage products" on public.products;
create policy "staff can manage products"
  on public.products for all to authenticated
  using ((select public.has_admin_role(array['owner', 'staff'])))
  with check (
    (select public.has_admin_role(array['owner', 'staff']))
    and (status <> 'published' or (
      average_set_weight_grams is not null
      and (select private.product_is_publishable(id, 0, set_count, title, care_instructions))
    ))
  );
commit;
