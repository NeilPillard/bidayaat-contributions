create or replace function public.get_student_classroom_state_without_desks(p_classroom_id uuid)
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
    jsonb_set(jsonb_set(jsonb_set(jsonb_set(m.value, '{assigned}', jsonb_build_array(v_student_name)),
      '{progress}', jsonb_build_object(v_student_name, coalesce(m.value->'progress'->v_student_name, '0'::jsonb))),
      '{claimed}', jsonb_build_object(v_student_name, coalesce(m.value->'claimed'->v_student_name, 'false'::jsonb))),
      '{_missionIndex}', to_jsonb((m.ordinality - 1)::integer)) order by m.ordinality
    ), '[]'::jsonb) from jsonb_array_elements(coalesce(v_state->'missions', '[]'::jsonb)) with ordinality m(value, ordinality)
    where coalesce(m.value->'assigned', '[]'::jsonb) @> jsonb_build_array(v_student_name)));
  return v_state;
end;
$$;

revoke all on function public.get_student_classroom_state_without_desks(uuid) from public, anon, authenticated;
