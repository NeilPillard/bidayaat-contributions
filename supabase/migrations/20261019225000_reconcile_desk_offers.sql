alter table public.classroom_desk_offers
  add column if not exists seller_student_id uuid references public.students(id) on delete set null;

update public.classroom_desk_offers o set seller_student_id=d.owner_student_id
from public.classroom_desks d
where o.desk_id=d.id and o.seller_student_id is null;

drop policy if exists "Teachers and offer participants can read desk offers" on public.classroom_desk_offers;
create policy "Teachers and offer participants can read desk offers" on public.classroom_desk_offers
  for select to authenticated using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id=classroom_desk_offers.classroom_id
        and m.user_id=(select auth.uid()) and m.role='student'
        and m.student_id in (classroom_desk_offers.buyer_student_id,classroom_desk_offers.seller_student_id)
    )
  );

create or replace function public.request_classroom_desk_offer(p_classroom_id uuid,p_desk_id uuid,p_amount numeric)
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

create or replace function public.review_classroom_desk_offer(p_classroom_id uuid,p_offer_id uuid,p_accept boolean)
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
    select s.* into v_seller from public.students s where s.id=v_offer.seller_student_id and s.classroom_id=p_classroom_id for update;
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

revoke all on function public.get_student_classroom_state_without_desks(uuid) from public,anon,authenticated;
