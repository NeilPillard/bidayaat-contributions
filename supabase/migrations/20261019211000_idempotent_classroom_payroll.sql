-- Map each job to a period so the same weekly, monthly, or one-time payroll
-- cannot be applied twice. Legacy ledger entries remain part of the index.
create unique index classroom_ledger_job_payroll_period_uidx
  on public.classroom_ledger_entries (
    classroom_id,
    student_id,
    description,
    (coalesce(metadata->>'period_key', 'week:' || coalesce(metadata->>'week', '1')))
  )
  where kind = 'job_payroll';

create or replace function public.pay_classroom_job(p_classroom_id uuid, p_job_index integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_state jsonb;
  v_jobs jsonb;
  v_job jsonb;
  v_student public.students%rowtype;
  v_student_state jsonb;
  v_students jsonb;
  v_earnings jsonb;
  v_pay numeric(14, 2);
  v_balance numeric(14, 2);
  v_earned numeric(14, 2);
  v_entry_id uuid;
  v_week integer;
  v_frequency text;
  v_period_key text;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if p_job_index is null or p_job_index < 0 then raise exception 'Invalid job'; end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;
  v_jobs := coalesce(v_state->'jobs', '[]'::jsonb);
  if p_job_index >= jsonb_array_length(v_jobs) then raise exception 'Job not found'; end if;
  v_job := v_jobs->p_job_index;
  if nullif(trim(v_job->>'employee'), '') is null then raise exception 'Assign a student to this job first'; end if;

  v_frequency := lower(coalesce(nullif(trim(v_job->>'frequency'), ''), 'weekly'));
  if v_frequency not in ('weekly', 'monthly', 'one-time') then raise exception 'Unsupported payroll schedule'; end if;
  v_week := greatest(coalesce((v_state->>'week')::integer, 1), 1);
  v_period_key := case
    when v_frequency = 'one-time' then 'once'
    when v_frequency = 'monthly' then 'month:' || ceil(v_week::numeric / 4)::integer::text
    else 'week:' || v_week::text
  end;

  v_pay := round((v_job->>'pay')::numeric, 2);
  if v_pay is null or v_pay <= 0 or v_pay > 100000 then raise exception 'Job pay must be greater than 0 and at most 100000'; end if;

  if (select count(*) from public.students s where s.classroom_id = p_classroom_id and s.name = v_job->>'employee') <> 1 then
    raise exception 'The job assignee must match exactly one classroom student';
  end if;
  select s.* into v_student from public.students s
  where s.classroom_id = p_classroom_id and s.name = v_job->>'employee'
  for update;

  if exists (
    select 1 from public.classroom_ledger_entries l
    where l.classroom_id = p_classroom_id
      and l.student_id = v_student.id
      and l.description = coalesce(v_job->>'name', 'Classroom job')
      and l.kind = 'job_payroll'
      and coalesce(l.metadata->>'period_key', 'week:' || coalesce(l.metadata->>'week', '1')) = v_period_key
  ) then
    raise exception 'This job has already been paid for the current payroll period';
  end if;

  select s.value into v_student_state
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;

  v_balance := round(coalesce((v_student_state->>'balance')::numeric, v_student.balance) + v_pay, 2);
  v_earned := round(coalesce((v_student_state->>'earned')::numeric, v_student.earned) + v_pay, 2);
  select coalesce(jsonb_agg(case when s.value->>'id' = v_student.legacy_id then
    s.value || jsonb_build_object('balance', v_balance, 'earned', v_earned)
    else s.value end order by s.ordinality), '[]'::jsonb)
  into v_students
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);

  v_earnings := coalesce(v_state->'earnings', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'legacy_student_id', v_student.legacy_id,
    'student', v_student.name,
    'amount', v_pay,
    'note', coalesce(v_job->>'name', 'Classroom job'),
    'week', v_week,
    'other', false,
    'created_at', v_now
  ));

  update public.classroom_state cs set
    state = jsonb_set(jsonb_set(v_state, '{students}', v_students), '{earnings}', v_earnings),
    updated_at = v_now
  where cs.owner_id = v_owner_id;
  update public.students s set balance = v_balance, earned = v_earned, updated_at = v_now where s.id = v_student.id;

  insert into public.classroom_ledger_entries (
    classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
  ) values (
    p_classroom_id, v_student.id, v_user_id, 'job_payroll', v_pay, v_balance,
    coalesce(v_job->>'name', 'Classroom job'),
    jsonb_build_object('week', v_week, 'employee', v_student.name, 'frequency', v_frequency, 'period_key', v_period_key), v_now
  ) returning id into v_entry_id;

  return jsonb_build_object('entry_id', v_entry_id, 'student', v_student.name, 'job', v_job->>'name', 'amount', v_pay,
                            'balance_after', v_balance, 'period_key', v_period_key);
end;
$$;
