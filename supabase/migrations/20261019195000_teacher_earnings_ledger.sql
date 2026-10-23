create table public.classroom_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  actor_id uuid not null references auth.users (id) on delete restrict,
  kind text not null,
  amount_delta numeric(14, 2) not null check (amount_delta <> 0),
  balance_after numeric(14, 2) not null,
  description text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index classroom_ledger_entries_student_idx
  on public.classroom_ledger_entries (classroom_id, student_id, created_at desc);

alter table public.classroom_ledger_entries enable row level security;
revoke all on public.classroom_ledger_entries from public, anon, authenticated;
grant select on public.classroom_ledger_entries to authenticated;

create policy "Teachers and linked students can read ledger entries"
  on public.classroom_ledger_entries for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_ledger_entries.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = classroom_ledger_entries.student_id
    )
  );

create function public.post_teacher_earning(
  p_classroom_id uuid,
  p_student_legacy_id text,
  p_amount numeric,
  p_note text,
  p_week integer,
  p_is_other boolean default false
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
  v_students jsonb;
  v_earnings jsonb;
  v_student_state jsonb;
  v_balance numeric(14, 2);
  v_earned numeric(14, 2);
  v_entry_id uuid;
  v_created_at timestamptz := now();
  v_note text := left(trim(coalesce(p_note, '')), 250);
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then
    raise exception 'Earning amount must be greater than 0 and at most 100000';
  end if;
  if p_week is null or p_week < 1 then raise exception 'Week must be at least 1'; end if;

  select c.owner_id into v_owner_id
  from public.classrooms c where c.id = p_classroom_id;
  select s.* into v_student
  from public.students s
  where s.classroom_id = p_classroom_id and s.legacy_id = p_student_legacy_id
  for update;
  if not found then raise exception 'Student not found in this classroom'; end if;

  select cs.state into v_state
  from public.classroom_state cs
  where cs.owner_id = v_owner_id
  for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

  select s.value into v_student_state
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;

  v_balance := round(coalesce((v_student_state->>'balance')::numeric, v_student.balance) + p_amount, 2);
  v_earned := round(coalesce((v_student_state->>'earned')::numeric, v_student.earned) + p_amount, 2);

  select coalesce(jsonb_agg(case when s.value->>'id' = v_student.legacy_id then
    s.value || jsonb_build_object('balance', v_balance, 'earned', v_earned)
    else s.value end order by s.ordinality), '[]'::jsonb)
  into v_students
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);

  v_earnings := coalesce(v_state->'earnings', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'legacy_student_id', v_student.legacy_id,
    'student', v_student.name,
    'amount', round(p_amount, 2),
    'note', v_note,
    'week', p_week,
    'other', p_is_other,
    'created_at', v_created_at
  ));

  update public.classroom_state cs set
    state = jsonb_set(jsonb_set(v_state, '{students}', v_students), '{earnings}', v_earnings),
    updated_at = v_created_at
  where cs.owner_id = v_owner_id;

  update public.students s set
    balance = v_balance,
    earned = v_earned,
    updated_at = v_created_at
  where s.id = v_student.id;

  insert into public.classroom_ledger_entries (
    classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
  ) values (
    p_classroom_id, v_student.id, v_user_id, 'teacher_earning', round(p_amount, 2), v_balance, v_note,
    jsonb_build_object('week', p_week, 'other', p_is_other), v_created_at
  ) returning id into v_entry_id;

  return jsonb_build_object(
    'entry_id', v_entry_id,
    'student', v_student.name,
    'amount', round(p_amount, 2),
    'balance_after', v_balance,
    'earned_after', v_earned
  );
end;
$$;

grant execute on function public.post_teacher_earning(uuid, text, numeric, text, integer, boolean) to authenticated;
revoke all on function public.post_teacher_earning(uuid, text, numeric, text, integer, boolean) from public, anon;
