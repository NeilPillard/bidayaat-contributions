create table if not exists public.public_demo_sessions (
  id uuid primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.public_demo_sessions enable row level security;
revoke all on public.public_demo_sessions from anon, authenticated;

create or replace function public.apply_public_demo_action(p_demo_id uuid, p_action text, p_state jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_demo_id is null or p_action is null or length(p_action) > 80 or p_state is null or pg_column_size(p_state) > 262144 then
    raise exception 'Invalid demo action';
  end if;
  insert into public.public_demo_sessions(id, state, updated_at)
  values (p_demo_id, p_state, now())
  on conflict (id) do update set state = excluded.state, updated_at = now();
  return p_state;
end;
$$;

create or replace function public.load_public_demo(p_demo_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select coalesce((select state from public.public_demo_sessions where id = p_demo_id), '{}'::jsonb)
$$;
revoke all on function public.apply_public_demo_action(uuid,text,jsonb) from public;
revoke all on function public.load_public_demo(uuid) from public;
grant execute on function public.apply_public_demo_action(uuid,text,jsonb) to anon, authenticated;
grant execute on function public.load_public_demo(uuid) to anon, authenticated;
