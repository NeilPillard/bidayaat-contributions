create table public.classroom_businesses (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  owner_student_id uuid references public.students (id) on delete set null,
  share_price numeric(14, 2) not null check (share_price > 0 and share_price <= 100000),
  shares_sold integer not null default 0 check (shares_sold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index classroom_businesses_classroom_idx on public.classroom_businesses (classroom_id, created_at, id);
alter table public.classroom_businesses enable row level security;
revoke all on public.classroom_businesses from public, anon, authenticated;
grant select on public.classroom_businesses to authenticated;

create policy "Teachers and students can read classroom businesses"
  on public.classroom_businesses for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_businesses.classroom_id
        and m.user_id = (select auth.uid()) and m.role = 'student'
    )
  );

create table public.classroom_business_share_transactions (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  business_id uuid not null references public.classroom_businesses (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  actor_id uuid not null references auth.users (id) on delete restrict,
  shares integer not null check (shares > 0),
  unit_price numeric(14, 2) not null check (unit_price > 0),
  total_amount numeric(14, 2) not null check (total_amount > 0),
  created_at timestamptz not null default now()
);
create index classroom_business_share_transactions_student_idx
  on public.classroom_business_share_transactions (classroom_id, student_id, created_at desc);
create index classroom_business_share_transactions_business_idx
  on public.classroom_business_share_transactions (business_id, created_at desc);
alter table public.classroom_business_share_transactions enable row level security;
revoke all on public.classroom_business_share_transactions from public, anon, authenticated;
grant select on public.classroom_business_share_transactions to authenticated;
create policy "Teachers and business share buyers can read transactions"
  on public.classroom_business_share_transactions for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_business_share_transactions.classroom_id
        and m.user_id = (select auth.uid()) and m.role = 'student'
        and m.student_id = classroom_business_share_transactions.student_id
    )
  );

-- Backfill the compatibility snapshot before the app switches to typed listings.
insert into public.classroom_businesses (classroom_id, name, description, owner_student_id, share_price, shares_sold)
select c.id, trim(b.value->>'name'), coalesce(b.value->>'description', ''), business_owner.id,
       (b.value->>'price')::numeric, greatest(coalesce((b.value->>'shares')::integer, 0), 0)
from public.classrooms c
join public.classroom_state cs on cs.owner_id = c.owner_id
cross join lateral jsonb_array_elements(coalesce(cs.state->'businesses', '[]'::jsonb)) b(value)
left join public.students business_owner on business_owner.classroom_id = c.id and business_owner.name = b.value->>'owner'
where nullif(trim(b.value->>'name'), '') is not null
  and coalesce((b.value->>'price')::numeric, 0) > 0;

create function public.sync_classroom_businesses_snapshot(p_classroom_id uuid)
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
  update public.classroom_state cs set state = jsonb_set(cs.state, '{businesses}', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'name', b.name, 'description', b.description,
      'owner', coalesce(s.name, ''), 'owner_student_id', b.owner_student_id,
      'price', b.share_price, 'shares', b.shares_sold
    ) order by b.created_at, b.id), '[]'::jsonb)
    from public.classroom_businesses b left join public.students s on s.id = b.owner_student_id
    where b.classroom_id = p_classroom_id
  )), updated_at = now() where cs.owner_id = v_owner_id;
end;
$$;
revoke all on function public.sync_classroom_businesses_snapshot(uuid) from public, anon, authenticated;

create function public.save_classroom_business(
  p_classroom_id uuid,
  p_name text,
  p_description text,
  p_owner_legacy_id text,
  p_share_price numeric,
  p_business_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
  v_state jsonb;
  v_owner_student_id uuid;
  v_business public.classroom_businesses%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if nullif(trim(p_name), '') is null or char_length(trim(p_name)) > 100 then raise exception 'Business name must be between 1 and 100 characters'; end if;
  if char_length(coalesce(p_description, '')) > 1000 then raise exception 'Description must be at most 1000 characters'; end if;
  if p_share_price is null or p_share_price <= 0 or p_share_price > 100000 then raise exception 'Share price must be greater than 0 and at most 100000'; end if;
  if nullif(trim(p_owner_legacy_id), '') is not null then
    select s.id into v_owner_student_id from public.students s
    where s.classroom_id = p_classroom_id and s.legacy_id = p_owner_legacy_id;
    if not found then raise exception 'Business owner not found in this classroom'; end if;
  else
    raise exception 'Choose a student owner';
  end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

  if p_business_id is null then
    insert into public.classroom_businesses (classroom_id, name, description, owner_student_id, share_price)
    values (p_classroom_id, trim(p_name), coalesce(p_description, ''), v_owner_student_id, round(p_share_price, 2))
    returning * into v_business;
  else
    update public.classroom_businesses b set name = trim(p_name), description = coalesce(p_description, ''),
      owner_student_id = v_owner_student_id, share_price = round(p_share_price, 2), updated_at = now()
    where b.id = p_business_id and b.classroom_id = p_classroom_id returning * into v_business;
    if not found then raise exception 'Classroom business not found'; end if;
  end if;
  perform public.sync_classroom_businesses_snapshot(p_classroom_id);
  return jsonb_build_object('id', v_business.id, 'name', v_business.name,
    'share_price', v_business.share_price, 'shares_sold', v_business.shares_sold);
end;
$$;

create or replace function public.purchase_student_business_share(p_classroom_id uuid, p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_membership public.classroom_memberships%rowtype;
  v_student public.students%rowtype;
  v_business public.classroom_businesses%rowtype;
  v_owner_id uuid;
  v_state jsonb;
  v_student_state jsonb;
  v_students jsonb;
  v_balance numeric(14, 2);
  v_assets numeric(14, 2);
  v_transaction_id uuid;
  v_entry_id uuid;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select m.* into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = v_user_id and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;
  select b.* into v_business from public.classroom_businesses b
  where b.id = p_business_id and b.classroom_id = p_classroom_id for update;
  if not found then raise exception 'Business listing not found'; end if;
  select s.* into v_student from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id for update;
  if not found then raise exception 'Student account not found'; end if;
  if v_business.owner_student_id = v_student.id then raise exception 'Business owners cannot buy their own shares'; end if;

  select s.value into v_student_state from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;
  v_balance := round(coalesce((v_student_state->>'balance')::numeric, v_student.balance) - v_business.share_price, 2);
  if v_balance < 0 then raise exception 'Insufficient classroom balance'; end if;
  v_assets := round(coalesce((v_student_state->>'assets')::numeric, v_student.assets) + v_business.share_price, 2);
  select coalesce(jsonb_agg(case when s.value->>'id' = v_student.legacy_id then
    s.value || jsonb_build_object('balance', v_balance, 'assets', v_assets)
    else s.value end order by s.ordinality), '[]'::jsonb)
  into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);
  update public.classroom_state cs set state = jsonb_set(v_state, '{students}', v_students), updated_at = v_now
  where cs.owner_id = v_owner_id;
  update public.students s set balance = v_balance, assets = v_assets, updated_at = v_now where s.id = v_student.id;
  update public.classroom_businesses b set shares_sold = b.shares_sold + 1, updated_at = v_now where b.id = v_business.id;

  insert into public.classroom_business_share_transactions (
    classroom_id, business_id, student_id, actor_id, shares, unit_price, total_amount, created_at
  ) values (p_classroom_id, v_business.id, v_student.id, v_user_id, 1, v_business.share_price, v_business.share_price, v_now)
  returning id into v_transaction_id;
  insert into public.classroom_ledger_entries (
    classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
  ) values (p_classroom_id, v_student.id, v_user_id, 'business_share_purchase', -v_business.share_price, v_balance,
    'Share in ' || v_business.name,
    jsonb_build_object('business_id', v_business.id, 'business_name', v_business.name,
      'transaction_id', v_transaction_id, 'shares', 1, 'unit_price', v_business.share_price), v_now)
  returning id into v_entry_id;
  perform public.sync_classroom_businesses_snapshot(p_classroom_id);
  return jsonb_build_object('entry_id', v_entry_id, 'transaction_id', v_transaction_id,
    'business_id', v_business.id, 'business', v_business.name, 'price', v_business.share_price,
    'balance_after', v_balance, 'shares_sold', v_business.shares_sold + 1);
end;
$$;

grant execute on function public.save_classroom_business(uuid, text, text, text, numeric, uuid) to authenticated;
grant execute on function public.purchase_student_business_share(uuid, uuid) to authenticated;
revoke all on function public.save_classroom_business(uuid, text, text, text, numeric, uuid) from public, anon;
revoke all on function public.purchase_student_business_share(uuid, integer) from public, anon, authenticated;
revoke all on function public.purchase_student_business_share(uuid, uuid) from public, anon;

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
  v_state := jsonb_set(v_state, '{businesses}', (select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id, 'name', b.name, 'description', b.description,
    'owner', coalesce(business_owner.name, ''), 'owner_student_id', b.owner_student_id,
    'price', b.share_price, 'shares', b.shares_sold
  ) order by b.created_at, b.id), '[]'::jsonb) from public.classroom_businesses b
    left join public.students business_owner on business_owner.id = b.owner_student_id where b.classroom_id = p_classroom_id));
  v_state := jsonb_set(v_state, '{businessHoldings}', (select coalesce(jsonb_agg(jsonb_build_object(
    'business_id', t.business_id, 'shares', t.shares_owned
  ) order by t.business_id), '[]'::jsonb) from (
    select tr.business_id, sum(tr.shares)::integer as shares_owned
    from public.classroom_business_share_transactions tr
    where tr.classroom_id = p_classroom_id and tr.student_id = v_membership.student_id
    group by tr.business_id
  ) t), true);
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

select public.sync_classroom_businesses_snapshot(c.id) from public.classrooms c
where exists (select 1 from public.classroom_businesses b where b.classroom_id = c.id);
