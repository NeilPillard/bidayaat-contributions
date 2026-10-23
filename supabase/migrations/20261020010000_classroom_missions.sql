create table public.classroom_missions (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  legacy_index integer not null check (legacy_index >= 0),
  title text not null,
  description text not null default '',
  reward_coins integer not null default 0 check (reward_coins >= 0),
  checks_required integer not null default 1 check (checks_required > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (classroom_id, legacy_index)
);

create table public.classroom_mission_assignments (
  mission_id uuid not null references public.classroom_missions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  check_ins integer not null default 0 check (check_ins >= 0),
  reward_claimed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (mission_id, student_id)
);

create index classroom_missions_class_order_idx on public.classroom_missions(classroom_id, legacy_index);
create index classroom_mission_assignments_student_idx on public.classroom_mission_assignments(student_id, mission_id);

alter table public.classroom_missions enable row level security;
alter table public.classroom_mission_assignments enable row level security;
revoke all on public.classroom_missions, public.classroom_mission_assignments from public, anon, authenticated;

create policy "Class members can read assigned missions"
on public.classroom_missions for select to authenticated
using (
  public.is_classroom_teacher(classroom_id)
  or exists (
    select 1 from public.classroom_mission_assignments a
    join public.classroom_memberships m on m.student_id = a.student_id
    where a.mission_id = classroom_missions.id
      and m.classroom_id = classroom_missions.classroom_id
      and m.user_id = auth.uid() and m.role = 'student'
  )
);

create policy "Members can read their mission progress"
on public.classroom_mission_assignments for select to authenticated
using (
  exists (
    select 1 from public.classroom_missions cm
    where cm.id = classroom_mission_assignments.mission_id
      and public.is_classroom_teacher(cm.classroom_id)
  )
  or exists (
    select 1 from public.classroom_memberships m
    where m.student_id = classroom_mission_assignments.student_id
      and m.user_id = auth.uid() and m.role = 'student'
  )
);

grant select on public.classroom_missions, public.classroom_mission_assignments to authenticated;

create function public.sync_classroom_missions_from_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_classroom_id uuid;
  v_mission jsonb;
  v_assignment jsonb;
  v_mission_row public.classroom_missions%rowtype;
  v_student public.students%rowtype;
  v_name text;
  v_index integer;
  v_progress integer;
  v_claimed boolean;
begin
  select c.id into v_classroom_id from public.classrooms c where c.owner_id = new.owner_id;
  if v_classroom_id is null then return new; end if;

  for v_mission, v_index in
    select item.value, (item.ordinality - 1)::integer
    from jsonb_array_elements(coalesce(new.state->'missions', '[]'::jsonb)) with ordinality item(value, ordinality)
  loop
    insert into public.classroom_missions(classroom_id, legacy_index, title, description, reward_coins, checks_required, updated_at)
    values (
      v_classroom_id, v_index, coalesce(nullif(trim(v_mission->>'title'), ''), 'Mission'),
      coalesce(v_mission->>'description', ''), greatest(0, coalesce((v_mission->>'reward')::integer, 0)),
      greatest(1, coalesce((v_mission->>'checks')::integer, 1)), now()
    )
    on conflict (classroom_id, legacy_index) do update set
      title = excluded.title,
      description = excluded.description,
      reward_coins = excluded.reward_coins,
      checks_required = excluded.checks_required,
      updated_at = now()
    returning * into v_mission_row;

    for v_name in select jsonb_array_elements_text(coalesce(v_mission->'assigned', '[]'::jsonb))
    loop
      select st.* into v_student from public.students st
      where st.classroom_id = v_classroom_id and st.name = v_name;
      if not found then continue; end if;
      v_progress := greatest(0, coalesce((v_mission->'progress'->>v_name)::integer, 0));
      v_claimed := coalesce((v_mission->'claimed'->>v_name)::boolean, false);
      insert into public.classroom_mission_assignments(mission_id, student_id, check_ins, reward_claimed, completed_at, updated_at)
      values (v_mission_row.id, v_student.id, v_progress, v_claimed, case when v_claimed then now() else null end, now())
      on conflict (mission_id, student_id) do update set
        check_ins = excluded.check_ins,
        reward_claimed = excluded.reward_claimed,
        completed_at = case when excluded.reward_claimed then coalesce(classroom_mission_assignments.completed_at, now()) else null end,
        updated_at = now();
    end loop;

    delete from public.classroom_mission_assignments a
    using public.students st
    where a.mission_id = v_mission_row.id and st.id = a.student_id
      and not (coalesce(v_mission->'assigned', '[]'::jsonb) @> jsonb_build_array(st.name));
  end loop;

  delete from public.classroom_missions cm
  where cm.classroom_id = v_classroom_id
    and not exists (
      select 1 from jsonb_array_elements(coalesce(new.state->'missions', '[]'::jsonb)) with ordinality item(value, ordinality)
      where (item.ordinality - 1)::integer = cm.legacy_index
    );
  return new;
end;
$$;

revoke all on function public.sync_classroom_missions_from_snapshot() from public, anon, authenticated;
create trigger sync_classroom_missions_from_snapshot
after insert or update of state on public.classroom_state
for each row execute function public.sync_classroom_missions_from_snapshot();

create function public.get_classroom_missions(p_classroom_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_is_teacher boolean;
  v_result jsonb;
begin
  v_is_teacher := public.is_classroom_teacher(p_classroom_id);
  if not v_is_teacher then
    select m.student_id into v_student_id from public.classroom_memberships m
    where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
    if v_student_id is null then raise exception 'Classroom membership required'; end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', cm.id,
    'title', cm.title,
    'description', cm.description,
    'reward', cm.reward_coins,
    'checks', cm.checks_required,
    'assigned', coalesce((select jsonb_agg(st.name order by st.name)
      from public.classroom_mission_assignments a join public.students st on st.id = a.student_id
      where a.mission_id = cm.id and (v_is_teacher or a.student_id = v_student_id)), '[]'::jsonb),
    'progress', coalesce((select jsonb_object_agg(st.name, a.check_ins)
      from public.classroom_mission_assignments a join public.students st on st.id = a.student_id
      where a.mission_id = cm.id and (v_is_teacher or a.student_id = v_student_id)), '{}'::jsonb),
    'claimed', coalesce((select jsonb_object_agg(st.name, a.reward_claimed)
      from public.classroom_mission_assignments a join public.students st on st.id = a.student_id
      where a.mission_id = cm.id and (v_is_teacher or a.student_id = v_student_id)), '{}'::jsonb),
    '_missionIndex', cm.legacy_index
  ) order by cm.legacy_index), '[]'::jsonb)
  into v_result
  from public.classroom_missions cm
  where cm.classroom_id = p_classroom_id
    and (v_is_teacher or exists (select 1 from public.classroom_mission_assignments a where a.mission_id = cm.id and a.student_id = v_student_id));
  return v_result;
end;
$$;

grant execute on function public.get_classroom_missions(uuid) to authenticated;
revoke all on function public.get_classroom_missions(uuid) from public, anon;

update public.classroom_state set state = state;
