create table public.classroom_desks (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  price numeric(14,2) not null check (price > 0 and price <= 100000),
  owner_student_id uuid references public.students(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (classroom_id, name)
);
create index classroom_desks_classroom_idx on public.classroom_desks(classroom_id, created_at, id);
alter table public.classroom_desks enable row level security;
revoke all on public.classroom_desks from public, anon, authenticated;
grant select on public.classroom_desks to authenticated;
create policy "Class members can read classroom desks" on public.classroom_desks
  for select to authenticated using (public.is_classroom_member(classroom_id));

create table public.classroom_desk_offers (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  desk_id uuid not null references public.classroom_desks(id) on delete cascade,
  buyer_student_id uuid not null references public.students(id) on delete cascade,
  seller_student_id uuid not null references public.students(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0 and amount <= 100000),
  status text not null default 'Pending' check (status in ('Pending','Accepted','Rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);
create index classroom_desk_offers_class_status_idx on public.classroom_desk_offers(classroom_id, status, created_at desc);
alter table public.classroom_desk_offers enable row level security;
revoke all on public.classroom_desk_offers from public, anon, authenticated;
grant select on public.classroom_desk_offers to authenticated;
create policy "Teachers and offer participants can read desk offers" on public.classroom_desk_offers
  for select to authenticated using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      join public.classroom_desks d on d.id = classroom_desk_offers.desk_id
      where m.classroom_id = classroom_desk_offers.classroom_id
        and m.user_id = (select auth.uid()) and m.role = 'student'
        and m.student_id in (classroom_desk_offers.buyer_student_id, classroom_desk_offers.seller_student_id)
    )
  );

create table public.classroom_desk_transactions (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  desk_id uuid not null references public.classroom_desks(id) on delete restrict,
  buyer_student_id uuid not null references public.students(id) on delete restrict,
  seller_student_id uuid references public.students(id) on delete restrict,
  offer_id uuid references public.classroom_desk_offers(id) on delete set null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index classroom_desk_transactions_class_idx on public.classroom_desk_transactions(classroom_id, created_at desc);
alter table public.classroom_desk_transactions enable row level security;
revoke all on public.classroom_desk_transactions from public, anon, authenticated;
grant select on public.classroom_desk_transactions to authenticated;
create policy "Teachers and desk transaction participants can read history" on public.classroom_desk_transactions
  for select to authenticated using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_desk_transactions.classroom_id
        and m.user_id = (select auth.uid()) and m.role = 'student'
        and m.student_id in (classroom_desk_transactions.buyer_student_id, classroom_desk_transactions.seller_student_id)
    )
  );

insert into public.classroom_desks(classroom_id, name, price, owner_student_id)
select c.id, trim(d.value->>'desk'),
       greatest(coalesce(nullif(d.value->>'price','')::numeric, nullif(cs.state->'settings'->>'deskPrice','')::numeric, 20), 0.01),
       owner.id
from public.classrooms c
join public.classroom_state cs on cs.owner_id=c.owner_id
cross join lateral jsonb_array_elements(coalesce(cs.state->'desks','[]'::jsonb)) d(value)
left join public.students owner on owner.classroom_id=c.id
  and (owner.legacy_id=d.value->>'owner_student_id' or owner.name=d.value->>'owner')
where nullif(trim(d.value->>'desk'),'') is not null
on conflict (classroom_id,name) do nothing;

create function public.sync_classroom_desks_snapshot(p_classroom_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner_id uuid;
begin
  select c.owner_id into v_owner_id from public.classrooms c where c.id=p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;
  update public.classroom_state cs set
    state=jsonb_set(cs.state,'{desks}',(
      select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'desk',d.name,'owner',coalesce(s.name,''),
        'owner_student_id',d.owner_student_id,'price',d.price) order by d.created_at,d.id),'[]'::jsonb)
      from public.classroom_desks d left join public.students s on s.id=d.owner_student_id
      where d.classroom_id=p_classroom_id
    )), updated_at=now()
  where cs.owner_id=v_owner_id;
end $$;
revoke all on function public.sync_classroom_desks_snapshot(uuid) from public,anon,authenticated;

create function public.purchase_classroom_desk(p_classroom_id uuid,p_desk_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid:=auth.uid(); v_membership public.classroom_memberships%rowtype;
  v_student public.students%rowtype; v_desk public.classroom_desks%rowtype;
  v_owner_id uuid; v_state jsonb; v_student_state jsonb; v_students jsonb;
  v_balance numeric(14,2); v_assets numeric(14,2); v_now timestamptz:=now(); v_tx uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select m.* into v_membership from public.classroom_memberships m
    where m.classroom_id=p_classroom_id and m.user_id=v_user_id and m.role='student';
  if not found then raise exception 'Student membership required'; end if;
  select c.owner_id into v_owner_id from public.classrooms c where c.id=p_classroom_id;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id=v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;
  select d.* into v_desk from public.classroom_desks d
    where d.id=p_desk_id and d.classroom_id=p_classroom_id for update;
  if not found then raise exception 'Desk not found'; end if;
  if v_desk.owner_student_id is not null then raise exception 'This desk is already owned'; end if;
  select s.* into v_student from public.students s
    where s.id=v_membership.student_id and s.classroom_id=p_classroom_id for update;
  if not found then raise exception 'Student account not found'; end if;
  select s.value into v_student_state from jsonb_array_elements(coalesce(v_state->'students','[]'::jsonb)) s(value)
    where s.value->>'id'=v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;
  v_balance:=round(coalesce((v_student_state->>'balance')::numeric,v_student.balance)-v_desk.price,2);
  if v_balance<0 then raise exception 'Insufficient classroom balance'; end if;
  v_assets:=round(coalesce((v_student_state->>'assets')::numeric,v_student.assets)+v_desk.price,2);
  select coalesce(jsonb_agg(case when s.value->>'id'=v_student.legacy_id then
    s.value||jsonb_build_object('balance',v_balance,'assets',v_assets) else s.value end order by s.ordinality),'[]'::jsonb)
    into v_students from jsonb_array_elements(coalesce(v_state->'students','[]'::jsonb)) with ordinality s(value,ordinality);
  update public.classroom_state cs set state=jsonb_set(v_state,'{students}',v_students),updated_at=v_now where cs.owner_id=v_owner_id;
  update public.students set balance=v_balance,assets=v_assets,updated_at=v_now where id=v_student.id;
  update public.classroom_desks set owner_student_id=v_student.id,updated_at=v_now where id=v_desk.id;
  insert into public.classroom_desk_transactions(classroom_id,desk_id,buyer_student_id,actor_id,amount,created_at)
    values(p_classroom_id,v_desk.id,v_student.id,v_user_id,v_desk.price,v_now) returning id into v_tx;
  insert into public.classroom_ledger_entries(classroom_id,student_id,actor_id,kind,amount_delta,balance_after,description,metadata,created_at)
    values(p_classroom_id,v_student.id,v_user_id,'desk_purchase',-v_desk.price,v_balance,'Classroom desk: '||v_desk.name,
      jsonb_build_object('desk_id',v_desk.id,'transaction_id',v_tx),v_now);
  perform public.sync_classroom_desks_snapshot(p_classroom_id);
  return jsonb_build_object('id',v_desk.id,'desk',v_desk.name,'amount',v_desk.price,'balance_after',v_balance);
end $$;

create function public.request_classroom_desk_offer(p_classroom_id uuid,p_desk_id uuid,p_amount numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_membership public.classroom_memberships%rowtype; v_desk public.classroom_desks%rowtype; v_offer_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select m.* into v_membership from public.classroom_memberships m
    where m.classroom_id=p_classroom_id and m.user_id=auth.uid() and m.role='student';
  if not found then raise exception 'Student membership required'; end if;
  if p_amount is null or p_amount<=0 or p_amount>100000 then raise exception 'Offer must be greater than zero'; end if;
  select d.* into v_desk from public.classroom_desks d where d.id=p_desk_id and d.classroom_id=p_classroom_id for update;
  if not found then raise exception 'Desk not found'; end if;
  if v_desk.owner_student_id is null then raise exception 'This desk is available to buy directly'; end if;
  if v_desk.owner_student_id=v_membership.student_id then raise exception 'You cannot make an offer on your own desk'; end if;
  insert into public.classroom_desk_offers(classroom_id,desk_id,buyer_student_id,seller_student_id,amount)
    values(p_classroom_id,v_desk.id,v_membership.student_id,v_desk.owner_student_id,round(p_amount,2)) returning id into v_offer_id;
  return jsonb_build_object('id',v_offer_id,'desk_id',v_desk.id,'amount',round(p_amount,2),'status','Pending');
end $$;

create function public.review_classroom_desk_offer(p_classroom_id uuid,p_offer_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid:=auth.uid(); v_offer public.classroom_desk_offers%rowtype;
  v_desk public.classroom_desks%rowtype; v_buyer public.students%rowtype; v_seller public.students%rowtype;
  v_owner_id uuid; v_state jsonb; v_buyer_state jsonb; v_seller_state jsonb; v_students jsonb;
  v_buyer_balance numeric(14,2); v_seller_balance numeric(14,2); v_buyer_assets numeric(14,2); v_seller_assets numeric(14,2);
  v_now timestamptz:=now(); v_status text; v_tx uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  select o.* into v_offer from public.classroom_desk_offers o
    where o.id=p_offer_id and o.classroom_id=p_classroom_id for update;
  if not found then raise exception 'Desk offer not found'; end if;
  if v_offer.status<>'Pending' then raise exception 'Desk offer is no longer pending'; end if;
  select d.* into v_desk from public.classroom_desks d where d.id=v_offer.desk_id for update;
  if v_desk.owner_student_id is null or v_desk.owner_student_id<>v_offer.seller_student_id then raise exception 'Desk owner has changed'; end if;
  v_status:=case when p_accept then 'Accepted' else 'Rejected' end;
  if p_accept then
    select c.owner_id into v_owner_id from public.classrooms c where c.id=p_classroom_id;
    select cs.state into v_state from public.classroom_state cs where cs.owner_id=v_owner_id for update;
    select s.* into v_buyer from public.students s where s.id=v_offer.buyer_student_id and s.classroom_id=p_classroom_id for update;
    select s.* into v_seller from public.students s where s.id=v_desk.owner_student_id and s.classroom_id=p_classroom_id for update;
    if v_state is null or v_buyer.id is null or v_seller.id is null then raise exception 'Desk transaction accounts are unavailable'; end if;
    select s.value into v_buyer_state from jsonb_array_elements(coalesce(v_state->'students','[]'::jsonb)) s(value) where s.value->>'id'=v_buyer.legacy_id;
    select s.value into v_seller_state from jsonb_array_elements(coalesce(v_state->'students','[]'::jsonb)) s(value) where s.value->>'id'=v_seller.legacy_id;
    if v_buyer_state is null or v_seller_state is null then raise exception 'Student game account is unavailable'; end if;
    v_buyer_balance:=round(coalesce((v_buyer_state->>'balance')::numeric,v_buyer.balance)-v_offer.amount,2);
    if v_buyer_balance<0 then raise exception 'Buyer has insufficient classroom balance'; end if;
    v_seller_balance:=round(coalesce((v_seller_state->>'balance')::numeric,v_seller.balance)+v_offer.amount,2);
    v_buyer_assets:=round(coalesce((v_buyer_state->>'assets')::numeric,v_buyer.assets)+v_offer.amount,2);
    v_seller_assets:=greatest(0,round(coalesce((v_seller_state->>'assets')::numeric,v_seller.assets)-v_desk.price,2));
    select coalesce(jsonb_agg(case
      when s.value->>'id'=v_buyer.legacy_id then s.value||jsonb_build_object('balance',v_buyer_balance,'assets',v_buyer_assets)
      when s.value->>'id'=v_seller.legacy_id then s.value||jsonb_build_object('balance',v_seller_balance,'assets',v_seller_assets)
      else s.value end order by s.ordinality),'[]'::jsonb)
      into v_students from jsonb_array_elements(coalesce(v_state->'students','[]'::jsonb)) with ordinality s(value,ordinality);
    update public.classroom_state cs set state=jsonb_set(v_state,'{students}',v_students),updated_at=v_now where cs.owner_id=v_owner_id;
    update public.students set balance=v_buyer_balance,assets=v_buyer_assets,updated_at=v_now where id=v_buyer.id;
    update public.students set balance=v_seller_balance,assets=v_seller_assets,updated_at=v_now where id=v_seller.id;
    update public.classroom_desks set owner_student_id=v_buyer.id,updated_at=v_now where id=v_desk.id;
    insert into public.classroom_desk_transactions(classroom_id,desk_id,buyer_student_id,seller_student_id,offer_id,actor_id,amount,created_at)
      values(p_classroom_id,v_desk.id,v_buyer.id,v_seller.id,v_offer.id,v_user_id,v_offer.amount,v_now) returning id into v_tx;
    insert into public.classroom_ledger_entries(classroom_id,student_id,actor_id,kind,amount_delta,balance_after,description,metadata,created_at) values
      (p_classroom_id,v_buyer.id,v_user_id,'desk_purchase',-v_offer.amount,v_buyer_balance,'Desk purchase: '||v_desk.name,jsonb_build_object('desk_id',v_desk.id,'transaction_id',v_tx),v_now),
      (p_classroom_id,v_seller.id,v_user_id,'desk_sale',v_offer.amount,v_seller_balance,'Desk sale: '||v_desk.name,jsonb_build_object('desk_id',v_desk.id,'transaction_id',v_tx),v_now);
    perform public.sync_classroom_desks_snapshot(p_classroom_id);
  end if;
  update public.classroom_desk_offers set status=v_status,reviewed_at=v_now,reviewed_by=v_user_id where id=v_offer.id;
  return jsonb_build_object('id',v_offer.id,'status',v_status,'amount',v_offer.amount,'desk',v_desk.name);
end $$;

grant execute on function public.purchase_classroom_desk(uuid,uuid) to authenticated;
grant execute on function public.request_classroom_desk_offer(uuid,uuid,numeric) to authenticated;
grant execute on function public.review_classroom_desk_offer(uuid,uuid,boolean) to authenticated;
revoke all on function public.purchase_classroom_desk(uuid,uuid) from public,anon;
revoke all on function public.request_classroom_desk_offer(uuid,uuid,numeric) from public,anon;
revoke all on function public.review_classroom_desk_offer(uuid,uuid,boolean) from public,anon;

alter function public.get_student_classroom_state(uuid) rename to get_student_classroom_state_without_desks;
revoke all on function public.get_student_classroom_state_without_desks(uuid) from public,anon,authenticated;
create function public.get_student_classroom_state(p_classroom_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_state jsonb; v_desks jsonb;
begin
  v_state:=public.get_student_classroom_state_without_desks(p_classroom_id);
  select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'desk',d.name,'price',d.price,
      'owner',coalesce(s.name,''),'owner_student_id',d.owner_student_id) order by d.created_at,d.id),'[]'::jsonb)
    into v_desks from public.classroom_desks d left join public.students s on s.id=d.owner_student_id
    where d.classroom_id=p_classroom_id;
  return jsonb_set(v_state,'{desks}',v_desks,true);
end $$;
grant execute on function public.get_student_classroom_state(uuid) to authenticated;
revoke all on function public.get_student_classroom_state(uuid) from public,anon;

select public.sync_classroom_desks_snapshot(c.id) from public.classrooms c
where exists (select 1 from public.classroom_desks d where d.classroom_id=c.id);
