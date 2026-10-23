create table public.student_stress_replays (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  actor_id uuid not null references auth.users (id) on delete restrict,
  scenario_id text not null,
  scenario_title text not null,
  portfolio_value_before numeric(16, 2) not null check (portfolio_value_before >= 0),
  portfolio_value_after numeric(16, 2) not null check (portfolio_value_after >= 0),
  holdings_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index student_stress_replays_student_idx
  on public.student_stress_replays (classroom_id, student_id, created_at desc);

alter table public.student_stress_replays enable row level security;
revoke all on public.student_stress_replays from public, anon, authenticated;
grant select on public.student_stress_replays to authenticated;

create policy "Teachers and linked students can read stress replays"
  on public.student_stress_replays for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = student_stress_replays.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = student_stress_replays.student_id
    )
  );

create function public.record_student_stress_replay(
  p_classroom_id uuid,
  p_student_legacy_id text,
  p_scenario_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_student public.students%rowtype;
  v_state jsonb;
  v_student_state jsonb;
  v_scenario jsonb;
  v_portfolio jsonb;
  v_holdings jsonb;
  v_before numeric(16, 2);
  v_after numeric(16, 2);
  v_replay_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select c.owner_id into v_owner_id
  from public.classrooms c
  where c.id = p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;

  select s.* into v_student
  from public.students s
  where s.classroom_id = p_classroom_id and s.legacy_id = p_student_legacy_id;
  if not found then raise exception 'Student not found in this classroom'; end if;

  if not public.is_classroom_teacher(p_classroom_id) and not exists (
    select 1 from public.classroom_memberships m
    where m.classroom_id = p_classroom_id
      and m.user_id = v_user_id
      and m.role = 'student'
      and m.student_id = v_student.id
  ) then
    raise exception 'Replay access denied for this student';
  end if;

  select cs.state into v_state
  from public.classroom_state cs
  where cs.owner_id = v_owner_id
  for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

  select s.value into v_student_state
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;

  select x.value into v_scenario
  from jsonb_array_elements(coalesce(v_state->'scenarios', '[]'::jsonb)) x(value)
  where x.value->>'id' = p_scenario_id;
  if v_scenario is null then raise exception 'Scenario is not available'; end if;

  v_portfolio := coalesce(v_student_state->'portfolio', '[]'::jsonb);
  select
    coalesce(sum((h.value->>'shares')::numeric * (q.value->>'price')::numeric), 0),
    coalesce(sum((h.value->>'shares')::numeric * (q.value->>'price')::numeric
      * (1 + coalesce((v_scenario->'impacts'->>(h.value->>'symbol'))::numeric, 0) / 100)), 0),
    coalesce(jsonb_agg(jsonb_build_object(
      'symbol', h.value->>'symbol',
      'shares', (h.value->>'shares')::integer,
      'price', (q.value->>'price')::numeric,
      'impact_percent', coalesce((v_scenario->'impacts'->>(h.value->>'symbol'))::numeric, 0),
      'value_before', round((h.value->>'shares')::numeric * (q.value->>'price')::numeric, 2),
      'value_after', round((h.value->>'shares')::numeric * (q.value->>'price')::numeric
        * (1 + coalesce((v_scenario->'impacts'->>(h.value->>'symbol'))::numeric, 0) / 100), 2)
    ) order by h.value->>'symbol'), '[]'::jsonb)
  into v_before, v_after, v_holdings
  from jsonb_array_elements(v_portfolio) h(value)
  join jsonb_array_elements(coalesce(v_state->'quotes', '[]'::jsonb)) q(value)
    on q.value->>'symbol' = h.value->>'symbol'
   and coalesce((q.value->>'quoteAvailable')::boolean, false);

  insert into public.student_stress_replays (
    classroom_id, student_id, actor_id, scenario_id, scenario_title,
    portfolio_value_before, portfolio_value_after, holdings_snapshot
  ) values (
    p_classroom_id, v_student.id, v_user_id, p_scenario_id, v_scenario->>'title',
    round(v_before, 2), round(v_after, 2), v_holdings
  ) returning id into v_replay_id;

  return jsonb_build_object(
    'id', v_replay_id,
    'scenario_id', p_scenario_id,
    'scenario_title', v_scenario->>'title',
    'portfolio_value_before', round(v_before, 2),
    'portfolio_value_after', round(v_after, 2),
    'change', round(v_after - v_before, 2),
    'holdings', v_holdings
  );
end;
$$;

grant execute on function public.record_student_stress_replay(uuid, text, text) to authenticated;
revoke all on function public.record_student_stress_replay(uuid, text, text) from public, anon;
