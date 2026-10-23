create table public.classroom_store_requests (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete restrict,
  item_index integer not null check (item_index >= 0),
  item_name text not null,
  item_category text not null default '',
  unit_price numeric(14, 2) not null check (unit_price > 0),
  tax_amount numeric(14, 2) not null default 0 check (tax_amount >= 0),
  total_amount numeric(14, 2) not null check (total_amount > 0),
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  reviewed_by uuid references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index classroom_store_requests_class_status_idx
  on public.classroom_store_requests (classroom_id, status, created_at desc);
create index classroom_store_requests_student_idx
  on public.classroom_store_requests (classroom_id, student_id, created_at desc);

alter table public.classroom_store_requests enable row level security;
revoke all on public.classroom_store_requests from public, anon, authenticated;
grant select on public.classroom_store_requests to authenticated;

create policy "Teachers and request owners can read store requests"
  on public.classroom_store_requests for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_store_requests.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = classroom_store_requests.student_id
    )
  );

create function public.request_classroom_store_purchase(
  p_classroom_id uuid,
  p_item_index integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_membership public.classroom_memberships%rowtype;
  v_student public.students%rowtype;
  v_owner_id uuid;
  v_state jsonb;
  v_item jsonb;
  v_balance numeric(14, 2);
  v_price numeric(14, 2);
  v_tax numeric(14, 2) := 0;
  v_total numeric(14, 2);
  v_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_item_index is null or p_item_index < 0 then raise exception 'Invalid store item'; end if;

  select m.* into v_membership
  from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = v_user_id and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom store is unavailable'; end if;

  if p_item_index >= jsonb_array_length(coalesce(v_state->'items', '[]'::jsonb)) then
    raise exception 'Store item not found';
  end if;
  v_item := v_state->'items'->p_item_index;
  if coalesce((v_item->>'stock')::integer, 0) <= 0 then raise exception 'This item is out of stock'; end if;
  v_price := round((v_item->>'price')::numeric, 2);
  if v_price is null or v_price <= 0 then raise exception 'Store item has an invalid price'; end if;

  select s.* into v_student from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id for update;
  if not found then raise exception 'Student account not found'; end if;
  select s.value into v_item from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_item is null then raise exception 'Student game account is unavailable'; end if;
  v_balance := round(coalesce((v_item->>'balance')::numeric, v_student.balance), 2);
  if coalesce((v_state->'settings'->>'storeTax')::boolean, false) then
    v_tax := round(v_price * greatest(coalesce((v_state->'settings'->>'taxRate')::numeric, 0), 0) / 100, 2);
  end if;
  v_total := v_price + v_tax;
  if v_balance < v_total then raise exception 'Not enough spending balance'; end if;

  insert into public.classroom_store_requests (
    classroom_id, student_id, requested_by, item_index, item_name, item_category,
    unit_price, tax_amount, total_amount
  ) values (
    p_classroom_id, v_student.id, v_user_id, p_item_index,
    left(coalesce(v_state->'items'->p_item_index->>'name', 'Store item'), 160),
    left(coalesce(v_state->'items'->p_item_index->>'category', ''), 100),
    v_price, v_tax, v_total
  ) returning id into v_id;

  return jsonb_build_object('id', v_id, 'item', v_state->'items'->p_item_index->>'name', 'total', v_total, 'status', 'Pending');
end;
$$;

create function public.review_classroom_store_request(
  p_classroom_id uuid,
  p_request_id uuid,
  p_approve boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.classroom_store_requests%rowtype;
  v_owner_id uuid;
  v_state jsonb;
  v_items jsonb;
  v_item jsonb;
  v_student public.students%rowtype;
  v_student_state jsonb;
  v_students jsonb;
  v_balance numeric(14, 2);
  v_status text;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom store is unavailable'; end if;
  select r.* into v_request from public.classroom_store_requests r
  where r.id = p_request_id and r.classroom_id = p_classroom_id for update;
  if not found then raise exception 'Purchase request not found'; end if;
  if v_request.status <> 'Pending' then raise exception 'Purchase request is no longer pending'; end if;

  if p_approve then
    v_items := coalesce(v_state->'items', '[]'::jsonb);
    if v_request.item_index >= jsonb_array_length(v_items) then raise exception 'Store item no longer exists'; end if;
    v_item := v_items->v_request.item_index;
    if coalesce((v_item->>'stock')::integer, 0) <= 0 then raise exception 'This item is out of stock'; end if;
    if v_item->>'name' is distinct from v_request.item_name then raise exception 'Store item changed after this request was created'; end if;

    select s.* into v_student from public.students s
    where s.id = v_request.student_id and s.classroom_id = p_classroom_id for update;
    if not found then raise exception 'Student account not found'; end if;
    select s.value into v_student_state from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
    where s.value->>'id' = v_student.legacy_id;
    if v_student_state is null then raise exception 'Student game account is unavailable'; end if;
    v_balance := round(coalesce((v_student_state->>'balance')::numeric, v_student.balance) - v_request.total_amount, 2);
    if v_balance < 0 then raise exception 'Student no longer has enough spending balance'; end if;

    v_student_state := jsonb_set(v_student_state, '{balance}', to_jsonb(v_balance), true);
    select coalesce(jsonb_agg(case when s.value->>'id' = v_student.legacy_id then v_student_state else s.value end order by s.ordinality), '[]'::jsonb)
    into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);
    v_item := jsonb_set(v_item, '{stock}', to_jsonb((v_item->>'stock')::integer - 1), true);
    v_items := jsonb_set(v_items, array[v_request.item_index::text], v_item, true);
    update public.classroom_state cs set state = jsonb_set(jsonb_set(v_state, '{items}', v_items), '{students}', v_students), updated_at = v_now
    where cs.owner_id = v_owner_id;
    update public.students s set balance = v_balance, updated_at = v_now where s.id = v_student.id;

    insert into public.classroom_ledger_entries (
      classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
    ) values (
      p_classroom_id, v_student.id, v_user_id, 'store_purchase', -v_request.total_amount, v_balance,
      'Store purchase: ' || v_request.item_name,
      jsonb_build_object('request_id', v_request.id, 'item_index', v_request.item_index,
                         'unit_price', v_request.unit_price, 'tax_amount', v_request.tax_amount), v_now
    );
  end if;

  v_status := case when p_approve then 'Approved' else 'Rejected' end;
  update public.classroom_store_requests r set status = v_status, reviewed_by = v_user_id, reviewed_at = v_now
  where r.id = v_request.id;
  return jsonb_build_object('id', v_request.id, 'status', v_status, 'item', v_request.item_name, 'total', v_request.total_amount);
end;
$$;

grant execute on function public.request_classroom_store_purchase(uuid, integer) to authenticated;
grant execute on function public.review_classroom_store_request(uuid, uuid, boolean) to authenticated;
revoke all on function public.request_classroom_store_purchase(uuid, integer) from public, anon;
revoke all on function public.review_classroom_store_request(uuid, uuid, boolean) from public, anon;
