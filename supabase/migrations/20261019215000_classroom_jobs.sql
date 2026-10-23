create table public.classroom_jobs (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  pay numeric(14, 2) not null check (pay > 0 and pay <= 100000),
  frequency text not null default 'weekly' check (frequency in ('weekly', 'monthly', 'one-time')),
  employee_student_id uuid references public.students (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index classroom_jobs_classroom_idx on public.classroom_jobs (classroom_id, created_at, id);
create index classroom_jobs_employee_idx on public.classroom_jobs (employee_student_id) where employee_student_id is not null;
alter table public.classroom_jobs enable row level security;
revoke all on public.classroom_jobs from public, anon, authenticated;
grant select on public.classroom_jobs to authenticated;

create policy "Teachers and assigned students can read classroom jobs"
  on public.classroom_jobs for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_jobs.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = classroom_jobs.employee_student_id
    )
  );

-- Move legacy snapshot jobs into the typed catalog before switching the UI.
insert into public.classroom_jobs (classroom_id, title, pay, frequency, employee_student_id)
select c.id, trim(j.value->>'name'), (j.value->>'pay')::numeric,
       lower(coalesce(nullif(trim(j.value->>'frequency'), ''), 'weekly')), s.id
from public.classrooms c
join public.classroom_state cs on cs.owner_id = c.owner_id
cross join lateral jsonb_array_elements(coalesce(cs.state->'jobs', '[]'::jsonb)) j(value)
left join public.students s on s.classroom_id = c.id and s.name = j.value->>'employee'
where nullif(trim(j.value->>'name'), '') is not null
  and coalesce((j.value->>'pay')::numeric, 0) > 0
  and lower(coalesce(nullif(trim(j.value->>'frequency'), ''), 'weekly')) in ('weekly', 'monthly', 'one-time');

create function public.sync_classroom_jobs_snapshot(p_classroom_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
begin
  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;
  update public.classroom_state cs set state = jsonb_set(
    jsonb_set(cs.state, '{jobs}', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', j.id, 'name', j.title, 'pay', j.pay, 'frequency', j.frequency,
        'employee', coalesce(s.name, '')
      ) order by j.created_at, j.id), '[]'::jsonb)
      from public.classroom_jobs j left join public.students s on s.id = j.employee_student_id
      where j.classroom_id = p_classroom_id
    )),
    '{students}', (
      select coalesce(jsonb_agg(st.value || jsonb_build_object('job', coalesce(
        (select j.title from public.classroom_jobs j where j.classroom_id = p_classroom_id
          and j.employee_student_id = student.id order by j.updated_at desc, j.created_at desc limit 1),
        nullif(student.job, ''), 'Student'
      )) order by st.ordinality), '[]'::jsonb)
      from jsonb_array_elements(coalesce(cs.state->'students', '[]'::jsonb)) with ordinality st(value, ordinality)
      join public.students student on student.classroom_id = p_classroom_id and student.legacy_id = st.value->>'id'
    )
  ), updated_at = now()
  where cs.owner_id = v_owner_id;
end;
$$;

revoke all on function public.sync_classroom_jobs_snapshot(uuid) from public, anon, authenticated;

create function public.save_classroom_job(
  p_classroom_id uuid,
  p_title text,
  p_pay numeric,
  p_frequency text,
  p_employee_legacy_id text default null,
  p_job_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.classroom_jobs%rowtype;
  v_old_employee uuid;
  v_employee uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if nullif(trim(p_title), '') is null or char_length(trim(p_title)) > 100 then raise exception 'Job title must be between 1 and 100 characters'; end if;
  if p_pay is null or p_pay <= 0 or p_pay > 100000 then raise exception 'Job pay must be greater than 0 and at most 100000'; end if;
  if lower(coalesce(nullif(trim(p_frequency), ''), 'weekly')) not in ('weekly', 'monthly', 'one-time') then raise exception 'Unsupported payroll schedule'; end if;

  if nullif(trim(p_employee_legacy_id), '') is not null then
    select s.id into v_employee from public.students s
    where s.classroom_id = p_classroom_id and s.legacy_id = p_employee_legacy_id;
    if not found then raise exception 'Job assignee not found in this classroom'; end if;
  end if;

  if p_job_id is null then
    insert into public.classroom_jobs (classroom_id, title, pay, frequency, employee_student_id)
    values (p_classroom_id, trim(p_title), round(p_pay, 2), lower(coalesce(nullif(trim(p_frequency), ''), 'weekly')), v_employee)
    returning * into v_job;
  else
    select j.employee_student_id into v_old_employee from public.classroom_jobs j
    where j.id = p_job_id and j.classroom_id = p_classroom_id for update;
    if not found then raise exception 'Classroom job not found'; end if;
    update public.classroom_jobs j set title = trim(p_title), pay = round(p_pay, 2),
      frequency = lower(coalesce(nullif(trim(p_frequency), ''), 'weekly')),
      employee_student_id = v_employee, updated_at = now()
    where j.id = p_job_id and j.classroom_id = p_classroom_id returning * into v_job;
  end if;

  update public.students s set job = coalesce((
    select j.title from public.classroom_jobs j where j.classroom_id = p_classroom_id
      and j.employee_student_id = s.id order by j.updated_at desc, j.created_at desc limit 1
  ), 'Student'), updated_at = now()
  where s.classroom_id = p_classroom_id and s.id in (v_old_employee, v_employee);
  perform public.sync_classroom_jobs_snapshot(p_classroom_id);
  return jsonb_build_object('id', v_job.id, 'title', v_job.title, 'pay', v_job.pay,
    'frequency', v_job.frequency, 'employee_student_id', v_job.employee_student_id);
end;
$$;

create function public.delete_classroom_job(p_classroom_id uuid, p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  delete from public.classroom_jobs j where j.id = p_job_id and j.classroom_id = p_classroom_id
    returning j.employee_student_id into v_employee;
  if not found then raise exception 'Classroom job not found'; end if;
  update public.students s set job = coalesce((
    select j.title from public.classroom_jobs j where j.classroom_id = p_classroom_id
      and j.employee_student_id = s.id order by j.updated_at desc, j.created_at desc limit 1
  ), 'Student'), updated_at = now()
  where s.classroom_id = p_classroom_id and s.id = v_employee;
  perform public.sync_classroom_jobs_snapshot(p_classroom_id);
  return jsonb_build_object('deleted', p_job_id);
end;
$$;

-- Keep legacy payroll records idempotent while allowing multiple same-title jobs.
drop index public.classroom_ledger_job_payroll_period_uidx;
create unique index classroom_ledger_job_payroll_period_uidx
  on public.classroom_ledger_entries (
    classroom_id, student_id,
    (coalesce(metadata->>'job_id', description)),
    (coalesce(metadata->>'period_key', 'week:' || coalesce(metadata->>'week', '1')))
  ) where kind = 'job_payroll';

create function public.pay_classroom_job(p_classroom_id uuid, p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_state jsonb;
  v_job public.classroom_jobs%rowtype;
  v_student public.students%rowtype;
  v_student_state jsonb;
  v_students jsonb;
  v_earnings jsonb;
  v_pay numeric(14, 2);
  v_balance numeric(14, 2);
  v_earned numeric(14, 2);
  v_entry_id uuid;
  v_week integer;
  v_period_key text;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;
  select j.* into v_job from public.classroom_jobs j
  where j.id = p_job_id and j.classroom_id = p_classroom_id for update;
  if not found then raise exception 'Classroom job not found'; end if;
  if v_job.employee_student_id is null then raise exception 'Assign a student to this job first'; end if;
  select s.* into v_student from public.students s
  where s.id = v_job.employee_student_id and s.classroom_id = p_classroom_id for update;
  if not found then raise exception 'Job assignee not found in this classroom'; end if;

  v_week := greatest(coalesce((v_state->>'week')::integer, 1), 1);
  v_period_key := case when v_job.frequency = 'one-time' then 'once'
    when v_job.frequency = 'monthly' then 'month:' || ceil(v_week::numeric / 4)::integer::text
    else 'week:' || v_week::text end;
  v_pay := round(v_job.pay, 2);
  if exists (select 1 from public.classroom_ledger_entries l where l.classroom_id = p_classroom_id
    and l.student_id = v_student.id and l.kind = 'job_payroll'
    and coalesce(l.metadata->>'job_id', l.description) = coalesce(v_job.id::text, v_job.title)
    and coalesce(l.metadata->>'period_key', 'week:' || coalesce(l.metadata->>'week', '1')) = v_period_key) then
    raise exception 'This job has already been paid for the current payroll period';
  end if;

  select s.value into v_student_state from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;
  v_balance := round(coalesce((v_student_state->>'balance')::numeric, v_student.balance) + v_pay, 2);
  v_earned := round(coalesce((v_student_state->>'earned')::numeric, v_student.earned) + v_pay, 2);
  select coalesce(jsonb_agg(case when s.value->>'id' = v_student.legacy_id then
    s.value || jsonb_build_object('balance', v_balance, 'earned', v_earned)
    else s.value end order by s.ordinality), '[]'::jsonb)
  into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);
  v_earnings := coalesce(v_state->'earnings', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'legacy_student_id', v_student.legacy_id, 'student', v_student.name, 'amount', v_pay,
    'note', v_job.title, 'week', v_week, 'other', false, 'created_at', v_now
  ));
  update public.classroom_state cs set state = jsonb_set(jsonb_set(v_state, '{students}', v_students), '{earnings}', v_earnings), updated_at = v_now
  where cs.owner_id = v_owner_id;
  update public.students s set balance = v_balance, earned = v_earned, updated_at = v_now where s.id = v_student.id;
  insert into public.classroom_ledger_entries (
    classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
  ) values (p_classroom_id, v_student.id, v_user_id, 'job_payroll', v_pay, v_balance, v_job.title,
    jsonb_build_object('job_id', v_job.id, 'week', v_week, 'employee', v_student.name,
      'frequency', v_job.frequency, 'period_key', v_period_key), v_now)
  returning id into v_entry_id;
  return jsonb_build_object('entry_id', v_entry_id, 'student', v_student.name, 'job', v_job.title,
    'amount', v_pay, 'balance_after', v_balance, 'period_key', v_period_key);
end;
$$;

revoke all on function public.pay_classroom_job(uuid, integer) from public, anon, authenticated;
grant execute on function public.save_classroom_job(uuid, text, numeric, text, text, uuid) to authenticated;
grant execute on function public.delete_classroom_job(uuid, uuid) to authenticated;
grant execute on function public.pay_classroom_job(uuid, uuid) to authenticated;
revoke all on function public.save_classroom_job(uuid, text, numeric, text, text, uuid) from public, anon;
revoke all on function public.delete_classroom_job(uuid, uuid) from public, anon;
revoke all on function public.pay_classroom_job(uuid, uuid) from public, anon;

create or replace function public.get_student_classroom_state(p_classroom_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_legacy_id text;
  v_student_name text;
  v_state jsonb;
begin
  select * into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;
  select s.legacy_id, s.name into v_legacy_id, v_student_name from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  if not found then raise exception 'Student record not found'; end if;
  select cs.state into v_state from public.classrooms c join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id;
  if v_state is null then raise exception 'Classroom state is unavailable'; end if;

  v_state := jsonb_set(v_state, '{students}', (select coalesce(jsonb_agg(s.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value) where s.value->>'id' = v_legacy_id));
  v_state := jsonb_set(v_state, '{earnings}', (select coalesce(jsonb_agg(e.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'earnings', '[]'::jsonb)) e(value) where e.value->>'student' = v_student_name));
  v_state := jsonb_set(v_state, '{transfers}', (select coalesce(jsonb_agg(t.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'transfers', '[]'::jsonb)) t(value) where t.value->>'from' = v_student_name or t.value->>'to' = v_student_name));
  v_state := jsonb_set(v_state, '{requests}', (select coalesce(jsonb_agg(r.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'requests', '[]'::jsonb)) r(value) where r.value->>'student' = v_student_name));
  v_state := jsonb_set(v_state, '{rewardRequests}', (select coalesce(jsonb_agg(r.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'rewardRequests', '[]'::jsonb)) r(value)
    where r.value->>'legacy_student_id' = v_legacy_id or (not (r.value ? 'legacy_student_id') and r.value->>'student' = v_student_name)));
  v_state := jsonb_set(v_state, '{tickets}', (select coalesce(jsonb_agg(t.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'tickets', '[]'::jsonb)) t(value) where t.value->>'student' = v_student_name));
  v_state := jsonb_set(v_state, '{jobs}', (select coalesce(jsonb_agg(jsonb_build_object(
    'id', j.id, 'name', j.title, 'pay', j.pay, 'frequency', j.frequency, 'employee', v_student_name
  ) order by j.created_at, j.id), '[]'::jsonb) from public.classroom_jobs j
    where j.classroom_id = p_classroom_id and j.employee_student_id = v_membership.student_id));
  v_state := jsonb_set(v_state, '{missions}', (select coalesce(jsonb_agg(
    jsonb_set(jsonb_set(jsonb_set(m.value, '{assigned}', jsonb_build_array(v_student_name)),
      '{progress}', jsonb_build_object(v_student_name, coalesce(m.value->'progress'->v_student_name, '0'::jsonb))),
      '{claimed}', jsonb_build_object(v_student_name, coalesce(m.value->'claimed'->v_student_name, 'false'::jsonb)))
    ), '[]'::jsonb) from jsonb_array_elements(coalesce(v_state->'missions', '[]'::jsonb)) m(value)
    where coalesce(m.value->'assigned', '[]'::jsonb) @> jsonb_build_array(v_student_name)));
  return v_state;
end;
$$;

grant execute on function public.get_student_classroom_state(uuid) to authenticated;
revoke all on function public.get_student_classroom_state(uuid) from public, anon;

select public.sync_classroom_jobs_snapshot(c.id) from public.classrooms c
where exists (select 1 from public.classroom_jobs j where j.classroom_id = c.id);
