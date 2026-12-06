begin;

grant update (recorded_at, payload) on public.ibd_journal_entries to authenticated;

drop policy if exists "Update own journal entries" on public.ibd_journal_entries;
create policy "Update own journal entries"
  on public.ibd_journal_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.remove_ibd_journal_entry(
  owner_id uuid,
  entry_id uuid,
  entry_kind text,
  entry_at timestamptz,
  kept_state jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if owner_id is null or owner_id is distinct from (select auth.uid()) then
    raise exception 'Journal account changed' using errcode = '42501';
  end if;

  if kept_state is not null then
    if entry_kind <> 'states' or jsonb_typeof(kept_state) <> 'object' then
      raise exception 'Invalid legacy bowel removal';
    end if;
    insert into public.ibd_journal_entries as existing (user_id, id, kind, recorded_at, payload)
      values (owner_id, entry_id, 'states', entry_at,
        (kept_state - array['bristol', 'amount', 'urgency', 'pain', 'blood', '_deleted']) || '{"_bowelDeleted":true}')
      on conflict (user_id, id) do update set payload =
        (existing.payload - array['bristol', 'amount', 'urgency', 'pain', 'blood']) || '{"_bowelDeleted":true}'
      where existing.kind = 'states' and not (existing.payload @> '{"_deleted":true}');
  else
    insert into public.ibd_journal_entries (user_id, id, kind, recorded_at, payload)
      values (owner_id, entry_id, entry_kind, 'epoch', '{"_deleted":true}')
      on conflict (user_id, id) do update set payload = '{"_deleted":true}', recorded_at = 'epoch';
  end if;
end;
$$;

revoke execute on function public.remove_ibd_journal_entry(uuid, uuid, text, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.remove_ibd_journal_entry(uuid, uuid, text, timestamptz, jsonb)
  to authenticated;

commit;
