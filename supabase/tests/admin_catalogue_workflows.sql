-- UAT/local only. Uses an existing owner and rolls back every fixture/change.
-- Image metadata is synthetic; this does not test Storage uploads or cleanup.
begin;
set local statement_timeout = '20s';
select set_config('request.jwt.claim.sub', (
  select user_id::text from public.staff_members
  where role = 'owner' and is_active order by user_id limit 1
), true);
set local role authenticated;

do $$
declare
  v_collection_id uuid;
  v_photo_id uuid;
  v_other_photo_id uuid;
  v_offer_id uuid;
  v_banner_id uuid;
  path text;
  paths text[];
  fixture_slug text := 'qa-rollback-' || gen_random_uuid()::text;
begin
  if not public.has_admin_role(array['owner']) then
    raise exception 'This rollback test needs an active UAT/local owner';
  end if;

  v_collection_id := public.create_collection_draft('QA rollback collection', fixture_slug, 'Synthetic; not for sale');
  if not exists (select 1 from public.collections where id = v_collection_id and status = 'draft') then
    raise exception 'Collection creation did not persist a private draft';
  end if;
  begin
    perform public.publish_collection(v_collection_id);
    raise exception 'Publishing a collection without photos succeeded';
  exception when sqlstate '22023' then null;
  end;

  update public.collections set description = 'Edited rollback fixture' where id = v_collection_id;
  if not exists (select 1 from public.collections where id = v_collection_id and description = 'Edited rollback fixture') then
    raise exception 'Collection editing did not persist';
  end if;
  v_photo_id := public.add_collection_media(v_collection_id, 'collections/' || v_collection_id || '/' || gen_random_uuid() || '.png', 'Synthetic first photo');
  v_other_photo_id := public.add_collection_media(v_collection_id, 'collections/' || v_collection_id || '/' || gen_random_uuid() || '.png', 'Synthetic second photo');
  if not public.move_collection_media_order(v_collection_id, v_other_photo_id, 'up') then
    raise exception 'Moving the second collection photo earlier failed';
  end if;
  if public.move_collection_media_order(v_collection_id, v_other_photo_id, 'up') then
    raise exception 'Moving the first collection photo earlier must be a no-op';
  end if;
  perform public.move_collection_order(v_collection_id, 'up');
  perform public.move_collection_order(v_collection_id, 'down');
  perform public.publish_collection(v_collection_id);
  path := public.delete_collection_media(v_collection_id, v_other_photo_id);
  if path is null or exists (select 1 from public.collection_media where id = v_other_photo_id) then
    raise exception 'Collection photo deletion failed';
  end if;
  begin
    perform public.delete_collection_media(v_collection_id, v_photo_id);
    raise exception 'Deleting the last published collection photo succeeded';
  exception when check_violation then null;
  end;

  v_offer_id := public.save_offer(null, 'QA rollback offer', 'collection', v_collection_id, 3::smallint, 1000, null, null, false);
  begin
    perform public.save_offer(v_offer_id, 'QA rollback offer', 'collection', v_collection_id, 3::smallint, 1000, null, null, true);
    raise exception 'Enabling an offer without a published banner succeeded';
  exception when check_violation then null;
  end;
  insert into public.offer_media (offer_id, storage_path, alt_text)
  values (v_offer_id, 'offers/' || v_offer_id || '/' || gen_random_uuid() || '.png', 'Synthetic banner')
  returning id into v_banner_id;
  update public.offer_media set status = 'published' where id = v_banner_id;
  perform public.save_offer(v_offer_id, 'QA rollback offer edited', 'collection', v_collection_id, 4::smallint, 1500, null, null, true);
  if not exists (select 1 from public.offers where id = v_offer_id and is_enabled and minimum_sets = 4 and discount_basis_points = 1500) then
    raise exception 'Offer editing/enabling failed';
  end if;
  begin
    perform public.delete_offer_media(v_offer_id, v_banner_id);
    raise exception 'Deleting the enabled offer banner succeeded';
  exception when check_violation then null;
  end;
  paths := public.replace_offer_banner(v_offer_id, 'offers/' || v_offer_id || '/' || gen_random_uuid() || '.png', 'Published replacement');
  if cardinality(paths) <> 1 or not exists (
    select 1 from public.offers as offer join public.offer_media as media on media.offer_id = offer.id
    where offer.id = v_offer_id and offer.is_enabled and media.status = 'published'
  ) then raise exception 'Published replacement did not preserve banner publication and availability'; end if;
  if not exists(select 1 from public.admin_media_cleanup where storage_path = paths[1]) then
    raise exception 'Replaced image was not queued for cleanup';
  end if;
  begin
    perform public.delete_collection(v_collection_id);
    raise exception 'Deleting a collection targeted by an offer succeeded';
  exception when foreign_key_violation then null;
  end;

  perform public.save_offer(v_offer_id, 'QA rollback offer edited', 'collection', v_collection_id, 4::smallint, 1500, null, null, false);
  paths := public.replace_offer_banner(v_offer_id, 'offers/' || v_offer_id || '/' || gen_random_uuid() || '.png', 'Synthetic replacement');
  if cardinality(paths) <> 1 or not exists (select 1 from public.offer_media as media where media.offer_id = v_offer_id and media.status = 'published') then
    raise exception 'Banner replacement did not preserve publication';
  end if;
  update public.offer_media set status = 'archived' where offer_id = v_offer_id;
  insert into public.offer_media (offer_id, storage_path, alt_text)
  values (v_offer_id, 'offers/' || v_offer_id || '/' || gen_random_uuid() || '.png', 'Second deletion test banner');
  paths := public.delete_offer(v_offer_id);
  if cardinality(paths) <> 2 or exists (select 1 from public.offers where id = v_offer_id) or exists (select 1 from public.offer_media where offer_id = v_offer_id) then
    raise exception 'Offer deletion failed';
  end if;
  v_other_photo_id := public.add_collection_media(v_collection_id, 'collections/' || v_collection_id || '/' || gen_random_uuid() || '.png', 'Second record deletion test photo');
  paths := public.delete_collection(v_collection_id);
  if cardinality(paths) <> 2 or exists (select 1 from public.collections where id = v_collection_id) or exists (select 1 from public.collection_media where collection_id = v_collection_id) then
    raise exception 'Collection deletion failed';
  end if;
  if not exists (select 1 from public.admin_media_cleanup where storage_path = paths[1]) then
    raise exception 'Deleted collection media was not queued for cleanup';
  end if;
end;
$$;
rollback;
