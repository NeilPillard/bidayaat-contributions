create function public.purchase_student_business_share(
  p_classroom_id uuid,
  p_business_index integer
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
  v_businesses jsonb;
  v_business jsonb;
  v_students jsonb;
  v_student_state jsonb;
  v_balance numeric(14, 2);
  v_assets numeric(14, 2);
  v_price numeric(14, 2);
  v_entry_id uuid;
  v_now timestamptz := now();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select m.* into v_membership
  from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = v_user_id and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select s.* into v_student from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id
  for update;
  if not found then raise exception 'Student account not found'; end if;

  select c.owner_id into v_owner_id from public.classrooms c where c.id = p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;
  select cs.state into v_state from public.classroom_state cs where cs.owner_id = v_owner_id for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

  v_businesses := coalesce(v_state->'businesses', '[]'::jsonb);
  if p_business_index is null or p_business_index < 0 or p_business_index >= jsonb_array_length(v_businesses) then
    raise exception 'Business listing not found';
  end if;
  v_business := v_businesses->p_business_index;
  if coalesce(v_business->>'owner', '') = v_student.name then raise exception 'Business owners cannot buy their own shares'; end if;
  v_price := round(coalesce((v_business->>'price')::numeric, 0), 2);
  if v_price <= 0 then raise exception 'Business share price must be greater than zero'; end if;

  select s.value into v_student_state
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student account is unavailable in the classroom snapshot'; end if;
  v_balance := round(coalesce((v_student_state->>'balance')::numeric, v_student.balance) - v_price, 2);
  if v_balance < 0 then raise exception 'Insufficient classroom balance'; end if;
  v_assets := round(coalesce((v_student_state->>'assets')::numeric, v_student.assets) + v_price, 2);

  v_business := jsonb_set(v_business, '{shares}', to_jsonb(coalesce((v_business->>'shares')::integer, 0) + 1), true);
  select coalesce(jsonb_agg(case when b.ordinality = p_business_index + 1 then v_business else b.value end order by b.ordinality), '[]'::jsonb)
  into v_businesses from jsonb_array_elements(v_businesses) with ordinality b(value, ordinality);
  select coalesce(jsonb_agg(case when s.value->>'id' = v_student.legacy_id then
    s.value || jsonb_build_object('balance', v_balance, 'assets', v_assets)
    else s.value end order by s.ordinality), '[]'::jsonb)
  into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);

  update public.classroom_state cs set
    state = jsonb_set(jsonb_set(v_state, '{businesses}', v_businesses), '{students}', v_students),
    updated_at = v_now
  where cs.owner_id = v_owner_id;
  update public.students s set balance = v_balance, assets = v_assets, updated_at = v_now where s.id = v_student.id;

  insert into public.classroom_ledger_entries (
    classroom_id, student_id, actor_id, kind, amount_delta, balance_after, description, metadata, created_at
  ) values (
    p_classroom_id, v_student.id, v_user_id, 'business_share_purchase', -v_price, v_balance,
    'Share in ' || coalesce(v_business->>'name', 'classroom business'),
    jsonb_build_object('business_name', v_business->>'name', 'price', v_price), v_now
  ) returning id into v_entry_id;

  return jsonb_build_object('entry_id', v_entry_id, 'business', v_business->>'name', 'price', v_price,
    'balance_after', v_balance, 'shares_owned_by_class', v_business->>'shares');
end;
$$;

grant execute on function public.purchase_student_business_share(uuid, integer) to authenticated;
revoke all on function public.purchase_student_business_share(uuid, integer) from public, anon;
