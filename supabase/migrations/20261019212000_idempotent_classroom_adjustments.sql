create table public.classroom_adjustment_runs (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  action text not null check (action in ('tax', 'interest', 'rent')),
  period_key text not null,
  week_number integer not null check (week_number >= 1),
  actor_id uuid not null references auth.users (id) on delete restrict,
  affected_students integer not null default 0 check (affected_students >= 0),
  total_charged numeric(16, 2) not null default 0 check (total_charged >= 0),
  created_at timestamptz not null default now(),
  unique (classroom_id, action, period_key)
);

alter table public.classroom_adjustment_runs enable row level security;
revoke all on public.classroom_adjustment_runs from public, anon, authenticated;
grant select on public.classroom_adjustment_runs to authenticated;
create policy "Teachers can read adjustment run history"
  on public.classroom_adjustment_runs for select to authenticated
  using (public.is_classroom_teacher(classroom_id));

-- Existing adjustment entries have no week metadata. Attribute them to the
-- classroom's current week so they cannot be immediately charged again.
insert into public.classroom_adjustment_runs (
  classroom_id, action, period_key, week_number, actor_id, affected_students, total_charged, created_at
)
select l.classroom_id,
       substring(l.kind from 7),
       'week:' || greatest(coalesce((cs.state->>'week')::integer, 1), 1)::text,
       greatest(coalesce((cs.state->>'week')::integer, 1), 1),
       (array_agg(l.actor_id order by l.created_at))[1],
       count(distinct l.student_id)::integer,
       round(sum(-l.amount_delta), 2),
       min(l.created_at)
from public.classroom_ledger_entries l
join public.classrooms c on c.id = l.classroom_id
join public.classroom_state cs on cs.owner_id = c.owner_id
where l.kind in ('class_tax', 'class_interest', 'class_rent')
group by l.classroom_id, substring(l.kind from 7), greatest(coalesce((cs.state->>'week')::integer, 1), 1)
on conflict (classroom_id, action, period_key) do nothing;

create or replace function public.apply_classroom_adjustment(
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
  v_week integer;
  v_period_key text;
  v_run_id uuid;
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
  v_week := greatest(coalesce((v_state->>'week')::integer, 1), 1);
  v_period_key := 'week:' || v_week::text;
  v_rate := coalesce((v_state->'settings'->>'interestRate')::numeric, 0);
  v_rent := coalesce((v_state->'settings'->>'rent')::numeric, 0);
  if p_action = 'interest' and v_rate < 0 then raise exception 'Interest rate cannot be negative'; end if;
  if p_action = 'rent' and v_rent < 0 then raise exception 'Rent cannot be negative'; end if;

  insert into public.classroom_adjustment_runs (classroom_id, action, period_key, week_number, actor_id)
  values (p_classroom_id, p_action, v_period_key, v_week, v_user_id)
  on conflict (classroom_id, action, period_key) do nothing
  returning id into v_run_id;
  if v_run_id is null then
    raise exception 'This classroom adjustment has already been applied for week %', v_week;
  end if;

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
        jsonb_build_object('rate', case when p_action='interest' then v_rate else null end,
                           'week', v_week, 'period_key', v_period_key), v_now
      );
      v_affected := v_affected + 1;
      v_total := v_total + v_charge;
    end if;

    v_students := v_students || jsonb_build_array(v_student_state);
    v_desk := null;
  end loop;

  update public.classroom_state cs set state = jsonb_set(v_state, '{students}', v_students), updated_at = v_now
  where cs.owner_id = v_owner_id;
  update public.classroom_adjustment_runs r set affected_students = v_affected, total_charged = round(v_total, 2)
  where r.id = v_run_id;

  return jsonb_build_object('action', p_action, 'week', v_week, 'affected_students', v_affected, 'total_charged', round(v_total, 2));
end;
$$;

grant execute on function public.apply_classroom_adjustment(uuid, text, numeric) to authenticated;
revoke all on function public.apply_classroom_adjustment(uuid, text, numeric) from public, anon;
