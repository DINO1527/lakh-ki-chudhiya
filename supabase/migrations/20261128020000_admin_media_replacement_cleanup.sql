-- Keep file cleanup retryable after an atomic record delete or banner swap.
begin;

create table public.admin_media_cleanup (
  storage_path text primary key check (length(storage_path) between 1 and 1024),
  created_at timestamptz not null default now()
);
alter table public.admin_media_cleanup enable row level security;
revoke all on public.admin_media_cleanup from public, anon, authenticated;
grant select, delete on public.admin_media_cleanup to authenticated;
create policy "active staff can retry private media cleanup"
  on public.admin_media_cleanup for all to authenticated
  using ((select public.has_admin_role(array['owner', 'staff'])))
  with check (false);

create function public.queue_deleted_admin_media()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  insert into public.admin_media_cleanup (storage_path)
  values (old.storage_path) on conflict (storage_path) do nothing;
  return old;
end;
$function$;
revoke all on function public.queue_deleted_admin_media() from public, anon, authenticated;
create trigger collection_media_queue_cleanup after delete on public.collection_media
  for each row execute function public.queue_deleted_admin_media();
create trigger offer_media_queue_cleanup after delete on public.offer_media
  for each row execute function public.queue_deleted_admin_media();

create or replace function public.replace_offer_banner(
  p_offer_id uuid, p_storage_path text, p_alt_text text
)
returns text[] language plpgsql security definer set search_path = ''
as $function$
declare
  offer_enabled boolean;
  old_paths text[];
  next_status text;
begin
  if not public.has_admin_role(array['owner', 'staff']) then
    raise exception 'Insufficient privilege' using errcode = '42501';
  end if;
  if p_offer_id is null or p_storage_path is null
    or p_storage_path !~ ('^offers/' || p_offer_id::text ||
      '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|avif)$')
    or p_alt_text is null or btrim(p_alt_text) = '' or length(p_alt_text) > 250 then
    raise exception 'Invalid offer banner details' using errcode = '22023';
  end if;
  select offer.is_enabled into offer_enabled from public.offers as offer
  where offer.id = p_offer_id for update;
  if not found then raise exception 'Offer not found' using errcode = 'P0002'; end if;

  select coalesce(array_agg(media.storage_path order by media.created_at, media.id), '{}'::text[]),
    case when offer_enabled or bool_or(media.status = 'published') then 'published' else 'draft' end
  into old_paths, next_status
  from public.offer_media as media where media.offer_id = p_offer_id;
  if p_storage_path = any(old_paths) then
    raise exception 'Replacement requires a new image file' using errcode = '22023';
  end if;

  -- The row lock and transaction keep shoppers from observing a partial swap.
  -- Existing enabled-banner triggers remain enforced at transaction boundaries.
  update public.offers set is_enabled = false where id = p_offer_id and is_enabled;
  delete from public.offer_media where offer_id = p_offer_id;
  insert into public.offer_media (offer_id, storage_path, alt_text, status)
  values (p_offer_id, p_storage_path, btrim(p_alt_text), next_status);
  if offer_enabled then update public.offers set is_enabled = true where id = p_offer_id; end if;
  return old_paths;
end;
$function$;
revoke all on function public.replace_offer_banner(uuid, text, text) from public, anon, authenticated;
grant execute on function public.replace_offer_banner(uuid, text, text) to authenticated;
commit;
