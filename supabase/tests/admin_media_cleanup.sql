-- UAT/local only: verify cleanup paths cannot be read or acknowledged by shoppers.
begin;
insert into public.admin_media_cleanup (storage_path)
values ('qa-rollback/cleanup-permission-check.png');

set local role anon;
do $$
begin
  begin
    perform storage_path from public.admin_media_cleanup;
    raise exception 'Anonymous callers can read private cleanup paths';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.admin_media_cleanup;
    raise exception 'Anonymous callers can acknowledge cleanup';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
do $$
declare affected bigint;
begin
  if exists(select 1 from public.admin_media_cleanup) then
    raise exception 'Unassigned callers can read private cleanup paths';
  end if;
  delete from public.admin_media_cleanup;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Unassigned callers can acknowledge cleanup'; end if;
  begin
    insert into public.admin_media_cleanup (storage_path) values ('qa-rollback/unauthorized.png');
    raise exception 'Callers can directly queue arbitrary file deletion';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
