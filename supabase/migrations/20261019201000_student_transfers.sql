create table public.classroom_transfers (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  from_student_id uuid not null references public.students (id) on delete cascade,
  to_student_id uuid not null references public.students (id) on delete cascade,
  from_name text not null,
  to_name text not null,
  requested_by uuid not null references auth.users (id) on delete restrict,
  reviewed_by uuid references auth.users (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Denied')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (from_student_id <> to_student_id)
);

create index classroom_transfers_class_status_idx
  on public.classroom_transfers (classroom_id, status, created_at desc);

alter table public.classroom_transfers enable row level security;
revoke all on public.classroom_transfers from public, anon, authenticated;
grant select on public.classroom_transfers to authenticated;

create policy "Teachers and transfer participants can read transfers"
  on public.classroom_transfers for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_transfers.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id in (classroom_transfers.from_student_id, classroom_transfers.to_student_id)
    )
  );

create function public.request_classroom_transfer(
  p_classroom_id uuid,
  p_recipient_legacy_id text,
  p_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_membership public.classroom_memberships%rowtype;
  v_sender public.students%rowtype;
  v_recipient public.students%rowtype;
  v_transfer_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'Transfer amount must be greater than 0 and at most 100000'; end if;

  select m.* into v_membership
  from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = v_user_id and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select s.* into v_sender from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id
  for update;
  if not found then raise exception 'Sender account not found'; end if;
  if v_sender.balance < p_amount then raise exception 'Insufficient classroom balance'; end if;

  select s.* into v_recipient from public.students s
  where s.classroom_id = p_classroom_id and s.legacy_id = p_recipient_legacy_id
  for share;
  if not found then raise exception 'Recipient not found in this classroom'; end if;
  if v_recipient.id = v_sender.id then raise exception 'Choose a different student'; end if;

  insert into public.classroom_transfers (
    classroom_id, from_student_id, to_student_id, from_name, to_name, requested_by, amount
  ) values (
    p_classroom_id, v_sender.id, v_recipient.id, v_sender.name, v_recipient.name, v_user_id, round(p_amount, 2)
  ) returning id into v_transfer_id;

  return jsonb_build_object(
    'id', v_transfer_id,
    'from', v_sender.name,
    'to', v_recipient.name,
    'amount', round(p_amount, 2),
    'status', 'Pending'
  );
end;
$$;

create function public.review_classroom_transfer(
  p_classroom_id uuid,
  p_transfer_id uuid,
  p_approve boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_transfer public.classroom_transfers%rowtype;
  v_owner_id uuid;
  v_state jsonb;
  v_from public.students%rowtype;
  v_to public.students%rowtype;
  v_from_state jsonb;
  v_to_state jsonb;
  v_students jsonb;
  v_from_after numeric(14, 2);
  v_to_after numeric(14, 2);
  v_status text;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;

  select t.* into v_transfer
  from public.classroom_transfers t
  where t.id = p_transfer_id and t.classroom_id = p_classroom_id
  for update;
  if not found then raise exception 'Transfer request not found'; end if;
  if v_transfer.status <> 'Pending' then raise exception 'Transfer request is no longer pending'; end if;

  if p_approve then
    select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
    select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
    if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

    perform 1 from public.students s
    where s.classroom_id = p_classroom_id and s.id in (v_transfer.from_student_id, v_transfer.to_student_id)
    order by s.id for update;

    select s.* into v_from from public.students s where s.id = v_transfer.from_student_id;
    select s.* into v_to from public.students s where s.id = v_transfer.to_student_id;
    select s.value into v_from_state from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
    where s.value->>'id' = v_from.legacy_id;
    select s.value into v_to_state from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
    where s.value->>'id' = v_to.legacy_id;
    if v_from_state is null or v_to_state is null then raise exception 'Transfer account is unavailable in the classroom snapshot'; end if;

    if coalesce((v_from_state->>'balance')::numeric, v_from.balance) < v_transfer.amount then
      raise exception 'Transfer denied: sender no longer has enough balance';
    end if;
    v_from_after := round(coalesce((v_from_state->>'balance')::numeric, v_from.balance) - v_transfer.amount, 2);
    v_to_after := round(coalesce((v_to_state->>'balance')::numeric, v_to.balance) + v_transfer.amount, 2);
    v_from_state := jsonb_set(v_from_state, '{balance}', to_jsonb(v_from_after), true);
    v_to_state := jsonb_set(v_to_state, '{balance}', to_jsonb(v_to_after), true);

    select coalesce(jsonb_agg(case
      when s.value->>'id' = v_from.legacy_id then v_from_state
      when s.value->>'id' = v_to.legacy_id then v_to_state
      else s.value end order by s.ordinality), '[]'::jsonb)
    into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);

    update public.classroom_state cs set state = jsonb_set(v_state, '{students}', v_students), updated_at = v_now
    where cs.owner_id = v_owner_id;
    update public.students s set balance = v_from_after, updated_at = v_now where s.id = v_from.id;
    update public.students s set balance = v_to_after, updated_at = v_now where s.id = v_to.id;

    insert into public.classroom_ledger_entries (
      classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
    ) values
      (p_classroom_id, v_from.id, v_user_id, 'transfer_out', -v_transfer.amount, v_from_after,
       'Transfer to ' || v_to.name, jsonb_build_object('transfer_id', v_transfer.id, 'counterparty', v_to.name), v_now),
      (p_classroom_id, v_to.id, v_user_id, 'transfer_in', v_transfer.amount, v_to_after,
       'Transfer from ' || v_from.name, jsonb_build_object('transfer_id', v_transfer.id, 'counterparty', v_from.name), v_now);
  end if;

  v_status := case when p_approve then 'Approved' else 'Denied' end;
  update public.classroom_transfers t set status = v_status, reviewed_by = v_user_id, reviewed_at = v_now
  where t.id = v_transfer.id;

  return jsonb_build_object('id', v_transfer.id, 'status', v_status, 'amount', v_transfer.amount, 'from', v_transfer.from_name, 'to', v_transfer.to_name);
end;
$$;

grant execute on function public.request_classroom_transfer(uuid, text, numeric) to authenticated;
grant execute on function public.review_classroom_transfer(uuid, uuid, boolean) to authenticated;
revoke all on function public.request_classroom_transfer(uuid, text, numeric) from public, anon;
revoke all on function public.review_classroom_transfer(uuid, uuid, boolean) from public, anon;
