create table if not exists public.classroom_state (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint classroom_state_state_is_object check (jsonb_typeof(state) = 'object')
);

alter table public.classroom_state enable row level security;

revoke all on table public.classroom_state from anon, authenticated;
grant select, insert, update, delete on table public.classroom_state to authenticated;

create policy "Users can read their own classroom state"
  on public.classroom_state for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Users can create their own classroom state"
  on public.classroom_state for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Users can update their own classroom state"
  on public.classroom_state for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Users can delete their own classroom state"
  on public.classroom_state for delete to authenticated
  using ((select auth.uid()) = owner_id);
