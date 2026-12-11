begin;

create table if not exists public.ibd_journal_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  kind text not null,
  recorded_at timestamptz not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, id)
);

alter table public.ibd_journal_entries
  drop constraint if exists ibd_journal_entries_kind_check,
  add constraint ibd_journal_entries_kind_check
    check (kind in ('states', 'bowels', 'weights', 'medicines', 'doses', 'medicationSchedules', 'injections', 'meals'));

alter table public.ibd_journal_entries enable row level security;
revoke all on public.ibd_journal_entries from public, anon, authenticated;
grant select, insert on public.ibd_journal_entries to authenticated;

drop policy if exists "Read own journal entries" on public.ibd_journal_entries;
create policy "Read own journal entries"
  on public.ibd_journal_entries for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Insert own journal entries" on public.ibd_journal_entries;
create policy "Insert own journal entries"
  on public.ibd_journal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

commit;
