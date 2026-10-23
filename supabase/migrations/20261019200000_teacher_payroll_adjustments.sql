create function public.pay_classroom_job(p_classroom_id uuid, p_job_index integer)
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

  v_pay := round((v_job->>'pay')::numeric, 2);
  if v_pay is null or v_pay <= 0 or v_pay > 100000 then raise exception 'Job pay must be greater than 0 and at most 100000'; end if;

  if (select count(*) from public.students s where s.classroom_id = p_classroom_id and s.name = v_job->>'employee') <> 1 then
    raise exception 'The job assignee must match exactly one classroom student';
  end if;
  select s.* into v_student from public.students s
  where s.classroom_id = p_classroom_id and s.name = v_job->>'employee'
  for update;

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
    'week', coalesce((v_state->>'week')::integer, 1),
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
    jsonb_build_object('week', coalesce((v_state->>'week')::integer, 1), 'employee', v_student.name), v_now
  ) returning id into v_entry_id;

  return jsonb_build_object('entry_id', v_entry_id, 'student', v_student.name, 'job', v_job->>'name', 'amount', v_pay, 'balance_after', v_balance);
end;
$$;

create function public.apply_classroom_adjustment(
  p_classroom_id uuid,
  p_action text,
  p_amount numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_state jsonb;
  v_students jsonb := '[]'::jsonb;
  v_student_state jsonb;
  v_student_row public.students%rowtype;
  v_student_name text;
  v_legacy_id text;
  v_balance numeric(14, 2);
  v_balance_after numeric(14, 2);
  v_savings numeric(14, 2);
  v_charge numeric(14, 2);
  v_rate numeric;
  v_rent numeric;
  v_desk jsonb;
  v_affected integer := 0;
  v_total numeric(16, 2) := 0;
  v_ordinality bigint;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if p_action is null or p_action not in ('tax', 'interest', 'rent') then raise exception 'Unsupported classroom adjustment'; end if;
  if p_action = 'tax' and (p_amount is null or p_amount <= 0 or p_amount > 100000) then
    raise exception 'Tax amount must be greater than 0 and at most 100000';
  end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;
  v_rate := coalesce((v_state->'settings'->>'interestRate')::numeric, 0);
  v_rent := coalesce((v_state->'settings'->>'rent')::numeric, 0);
  if p_action = 'interest' and v_rate < 0 then raise exception 'Interest rate cannot be negative'; end if;
  if p_action = 'rent' and v_rent < 0 then raise exception 'Rent cannot be negative'; end if;

  for v_student_state, v_ordinality in
    select s.value, s.ordinality
    from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality)
    order by s.ordinality
  loop
    v_legacy_id := v_student_state->>'id';
    v_student_name := v_student_state->>'name';
    v_balance := coalesce((v_student_state->>'balance')::numeric, 0);
    v_savings := coalesce((v_student_state->>'savings')::numeric, 0);
    v_charge := 0;

    if p_action = 'tax' then
      v_charge := round(p_amount, 2);
    elsif p_action = 'interest' and v_savings < 0 and v_rate > 0 then
      v_charge := ceil((-v_savings) * v_rate / 100);
    elsif p_action = 'rent' and v_rent > 0 then
      select d.value into v_desk from jsonb_array_elements(coalesce(v_state->'desks', '[]'::jsonb)) d(value)
      where d.value->>'owner' = v_student_name limit 1;
      if v_desk is not null then v_charge := round(v_rent, 2); end if;
    end if;

    if v_charge > 0 then
      select s.* into v_student_row from public.students s
      where s.classroom_id = p_classroom_id and s.legacy_id = v_legacy_id
      for update;
      if not found then raise exception 'Student record is missing from the roster'; end if;
      v_balance_after := round(v_balance - v_charge, 2);
      v_student_state := jsonb_set(v_student_state, '{balance}', to_jsonb(v_balance_after), true);
      update public.students s set balance = v_balance_after, updated_at = v_now where s.id = v_student_row.id;
      insert into public.classroom_ledger_entries (
        classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
      ) values (
        p_classroom_id, v_student_row.id, v_user_id, 'class_' || p_action, -v_charge, v_balance_after,
        case p_action when 'tax' then 'Class tax' when 'interest' then 'Debt interest' else 'Desk rent' end,
        jsonb_build_object('rate', case when p_action='interest' then v_rate else null end), v_now
      );
      v_affected := v_affected + 1;
      v_total := v_total + v_charge;
    end if;

    v_students := v_students || jsonb_build_array(v_student_state);
    v_desk := null;
  end loop;

  update public.classroom_state cs set
    state = jsonb_set(v_state, '{students}', v_students),
    updated_at = v_now
  where cs.owner_id = v_owner_id;

  return jsonb_build_object('action', p_action, 'affected_students', v_affected, 'total_charged', round(v_total, 2));
end;
$$;

grant execute on function public.pay_classroom_job(uuid, integer) to authenticated;
grant execute on function public.apply_classroom_adjustment(uuid, text, numeric) to authenticated;
revoke all on function public.pay_classroom_job(uuid, integer) from public, anon;
revoke all on function public.apply_classroom_adjustment(uuid, text, numeric) from public, anon;
