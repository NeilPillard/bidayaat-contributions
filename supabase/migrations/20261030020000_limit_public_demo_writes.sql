alter table public.public_demo_sessions
  add column if not exists write_window_started_at timestamptz not null default now(),
  add column if not exists write_count integer not null default 0;

create or replace function public.apply_public_demo_action(p_demo_id uuid, p_action text, p_state jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved_state jsonb;
begin
  if p_demo_id is null or p_action is null or length(p_action) > 80 or p_state is null or pg_column_size(p_state) > 262144 then
    raise exception 'Invalid demo action';
  end if;

  if not exists (select 1 from public.public_demo_sessions where id = p_demo_id) then
    perform pg_advisory_xact_lock(hashtext('public_demo_sessions_capacity'));
    delete from public.public_demo_sessions where updated_at < now() - interval '90 days';
    if not exists (select 1 from public.public_demo_sessions where id = p_demo_id) then
      if (select count(*) from public.public_demo_sessions) >= 1000 then
        raise exception 'Public demo capacity reached';
      end if;
      insert into public.public_demo_sessions(id, state, updated_at, write_window_started_at, write_count)
      values (p_demo_id, p_state, now(), now(), 1);
      return p_state;
    end if;
  end if;

  insert into public.public_demo_sessions(id, state, updated_at, write_window_started_at, write_count)
  values (p_demo_id, p_state, now(), now(), 1)
  on conflict (id) do update set
    state = excluded.state,
    updated_at = now(),
    write_window_started_at = case when public.public_demo_sessions.write_window_started_at < now() - interval '1 minute' then now() else public.public_demo_sessions.write_window_started_at end,
    write_count = case when public.public_demo_sessions.write_window_started_at < now() - interval '1 minute' then 1 else public.public_demo_sessions.write_count + 1 end
  where public.public_demo_sessions.write_count < 120
     or public.public_demo_sessions.write_window_started_at < now() - interval '1 minute'
  returning state into saved_state;

  if saved_state is null then
    raise exception 'Demo write rate limit exceeded';
  end if;
  return saved_state;
end;
$$;

revoke all on function public.apply_public_demo_action(uuid,text,jsonb) from public;
grant execute on function public.apply_public_demo_action(uuid,text,jsonb) to anon, authenticated;
