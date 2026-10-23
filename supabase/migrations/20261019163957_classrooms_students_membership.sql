create table public.classrooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  teacher_name text not null check (length(trim(teacher_name)) between 1 and 120),
  currency text not null default 'C' check (length(currency) between 1 and 8),
  week integer not null default 1 check (week >= 1),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  legacy_id text not null,
  name text not null check (length(trim(name)) between 1 and 120),
  balance numeric(12, 2) not null default 0,
  savings numeric(12, 2) not null default 0,
  assets numeric(12, 2) not null default 0 check (assets >= 0),
  earned numeric(12, 2) not null default 0 check (earned >= 0),
  level integer not null default 1 check (level >= 1),
  job text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (classroom_id, legacy_id)
);

create table public.classroom_memberships (
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('teacher', 'student')),
  student_id uuid references public.students (id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (classroom_id, user_id),
  check ((role = 'teacher' and student_id is null) or (role = 'student' and student_id is not null))
);

create unique index classroom_memberships_student_once
  on public.classroom_memberships (classroom_id, student_id)
  where student_id is not null;

create table public.student_invite_codes (
  student_id uuid primary key references public.students (id) on delete cascade,
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz not null default now(),
  unique (classroom_id, student_id)
);

create index students_classroom_idx on public.students (classroom_id, name);
create index classroom_memberships_user_idx on public.classroom_memberships (user_id, classroom_id);

create function public.is_classroom_member(p_classroom_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classroom_memberships m
    where m.classroom_id = p_classroom_id and m.user_id = (select auth.uid())
  );
$$;

create function public.is_classroom_teacher(p_classroom_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classroom_memberships m
    where m.classroom_id = p_classroom_id
      and m.user_id = (select auth.uid())
      and m.role = 'teacher'
  );
$$;

alter table public.classrooms enable row level security;
alter table public.students enable row level security;
alter table public.classroom_memberships enable row level security;
alter table public.student_invite_codes enable row level security;

revoke all on public.classrooms, public.students, public.classroom_memberships, public.student_invite_codes from public, anon, authenticated;
grant select on public.classrooms, public.students, public.classroom_memberships, public.student_invite_codes to authenticated;

create policy "Class members can read their classrooms"
  on public.classrooms for select to authenticated
  using (public.is_classroom_member(id));

create policy "Class members can read the classroom roster"
  on public.students for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = students.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = students.id
    )
  );

create policy "Users can read their own membership and teachers can read class memberships"
  on public.classroom_memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.is_classroom_teacher(classroom_id));

create policy "Teachers can read student invite codes"
  on public.student_invite_codes for select to authenticated
  using (public.is_classroom_teacher(classroom_id));

create function public.create_classroom(p_name text, p_teacher_name text, p_currency text default 'C')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_classroom_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if nullif(trim(p_name), '') is null then raise exception 'Class name is required'; end if;
  if nullif(trim(p_teacher_name), '') is null then raise exception 'Teacher name is required'; end if;

  insert into public.classrooms (owner_id, name, teacher_name, currency)
  values (v_user_id, trim(p_name), trim(p_teacher_name), coalesce(nullif(trim(p_currency), ''), 'C'))
  returning id into v_classroom_id;

  insert into public.classroom_memberships (classroom_id, user_id, role, display_name)
  values (v_classroom_id, v_user_id, 'teacher', trim(p_teacher_name));

  return v_classroom_id;
end;
$$;

create function public.add_classroom_student(p_classroom_id uuid, p_name text, p_starting_balance numeric default 0)
returns table (student_id uuid, join_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_join_code text;
begin
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if nullif(trim(p_name), '') is null then raise exception 'Student name is required'; end if;
  if p_starting_balance is null or p_starting_balance < 0 then raise exception 'Starting balance must be zero or more'; end if;

  insert into public.students (classroom_id, legacy_id, name, balance)
  values (p_classroom_id, 'student-' || replace(gen_random_uuid()::text, '-', ''), trim(p_name), p_starting_balance)
  returning id into v_student_id;

  insert into public.student_invite_codes (student_id, classroom_id)
  values (v_student_id, p_classroom_id)
  returning student_invite_codes.join_code into v_join_code;

  return query select v_student_id, v_join_code;
end;
$$;

create function public.join_classroom_as_student(p_join_code text)
returns table (classroom_id uuid, student_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_classroom_id uuid;
  v_student_id uuid;
  v_student_name text;
  v_existing_student_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select i.classroom_id, i.student_id, s.name
    into v_classroom_id, v_student_id, v_student_name
  from public.student_invite_codes i
  join public.students s on s.id = i.student_id
  where i.join_code = upper(trim(p_join_code));
  if v_student_id is null then raise exception 'Join code is invalid'; end if;

  select m.student_id into v_existing_student_id
  from public.classroom_memberships m
  where m.classroom_id = v_classroom_id and m.user_id = v_user_id;
  if found and v_existing_student_id is distinct from v_student_id then
    raise exception 'This account is already linked to another student in this class';
  end if;

  insert into public.classroom_memberships (classroom_id, user_id, role, student_id, display_name)
  values (v_classroom_id, v_user_id, 'student', v_student_id, v_student_name)
  on conflict (classroom_id, user_id) do nothing;

  return query select v_classroom_id, v_student_id;
end;
$$;

create function public.save_classroom_snapshot(p_classroom_id uuid, p_state jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
begin
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if jsonb_typeof(p_state) <> 'object' then raise exception 'Classroom state must be an object'; end if;
  select owner_id into v_owner_id from public.classrooms where id = p_classroom_id;
  if v_owner_id is null or v_owner_id <> auth.uid() then raise exception 'Only the class owner can save this classroom'; end if;

  update public.classrooms set
    name = coalesce(nullif(trim(p_state->>'className'), ''), name),
    teacher_name = coalesce(nullif(trim(p_state->>'teacher'), ''), teacher_name),
    currency = coalesce(nullif(trim(p_state->>'currency'), ''), currency),
    week = greatest(1, coalesce((p_state->>'week')::integer, week)),
    settings = coalesce(p_state->'settings', settings),
    updated_at = now()
  where id = p_classroom_id;

  insert into public.students (classroom_id, legacy_id, name, balance, savings, assets, earned, level, job)
  select p_classroom_id,
         coalesce(nullif(s.value->>'id', ''), 'student-' || replace(gen_random_uuid()::text, '-', '')),
         trim(s.value->>'name'),
         coalesce((s.value->>'balance')::numeric, 0),
         coalesce((s.value->>'savings')::numeric, 0),
         coalesce((s.value->>'assets')::numeric, 0),
         coalesce((s.value->>'earned')::numeric, 0),
         greatest(1, coalesce((s.value->>'level')::integer, 1)),
         coalesce(s.value->>'job', '')
  from jsonb_array_elements(coalesce(p_state->'students', '[]'::jsonb)) as s(value)
  where nullif(trim(s.value->>'name'), '') is not null
  on conflict (classroom_id, legacy_id) do update set
    name = excluded.name,
    balance = excluded.balance,
    savings = excluded.savings,
    assets = excluded.assets,
    earned = excluded.earned,
    level = excluded.level,
    job = excluded.job,
    updated_at = now();

  delete from public.students st
  where st.classroom_id = p_classroom_id
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_state->'students', '[]'::jsonb)) as s(value)
      where s.value->>'id' = st.legacy_id
    );

  insert into public.classroom_state (owner_id, state, updated_at)
  values (v_owner_id, p_state, now())
  on conflict (owner_id) do update set state = excluded.state, updated_at = excluded.updated_at;
end;
$$;

grant execute on function public.is_classroom_member(uuid) to authenticated;
grant execute on function public.is_classroom_teacher(uuid) to authenticated;
grant execute on function public.create_classroom(text, text, text) to authenticated;
grant execute on function public.add_classroom_student(uuid, text, numeric) to authenticated;
grant execute on function public.join_classroom_as_student(text) to authenticated;
grant execute on function public.save_classroom_snapshot(uuid, jsonb) to authenticated;

revoke all on function public.is_classroom_member(uuid) from public, anon;
revoke all on function public.is_classroom_teacher(uuid) from public, anon;
revoke all on function public.create_classroom(text, text, text) from public, anon;
revoke all on function public.add_classroom_student(uuid, text, numeric) from public, anon;
revoke all on function public.join_classroom_as_student(text) from public, anon;
revoke all on function public.save_classroom_snapshot(uuid, jsonb) from public, anon;

insert into public.classrooms (owner_id, name, teacher_name, currency, week, settings)
select cs.owner_id,
       coalesce(nullif(trim(cs.state->>'className'), ''), 'My Classroom'),
       coalesce(nullif(trim(cs.state->>'teacher'), ''), 'Teacher'),
       coalesce(nullif(trim(cs.state->>'currency'), ''), 'C'),
       greatest(1, coalesce((cs.state->>'week')::integer, 1)),
       coalesce(cs.state->'settings', '{}'::jsonb)
from public.classroom_state cs
on conflict do nothing;

insert into public.classroom_memberships (classroom_id, user_id, role, display_name)
select c.id, c.owner_id, 'teacher', c.teacher_name
from public.classrooms c
on conflict (classroom_id, user_id) do nothing;

insert into public.students (classroom_id, legacy_id, name, balance, savings, assets, earned, level, job)
select c.id,
       coalesce(nullif(s.value->>'id', ''), 'student-' || replace(gen_random_uuid()::text, '-', '')),
       trim(s.value->>'name'),
       coalesce((s.value->>'balance')::numeric, 0),
       coalesce((s.value->>'savings')::numeric, 0),
       coalesce((s.value->>'assets')::numeric, 0),
       coalesce((s.value->>'earned')::numeric, 0),
       greatest(1, coalesce((s.value->>'level')::integer, 1)),
       coalesce(s.value->>'job', '')
from public.classrooms c
join public.classroom_state cs on cs.owner_id = c.owner_id
cross join lateral jsonb_array_elements(coalesce(cs.state->'students', '[]'::jsonb)) as s(value)
where nullif(trim(s.value->>'name'), '') is not null
on conflict (classroom_id, legacy_id) do nothing;

insert into public.student_invite_codes (student_id, classroom_id)
select s.id, s.classroom_id from public.students s
on conflict (student_id) do nothing;
