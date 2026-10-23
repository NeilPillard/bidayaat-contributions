create function public.get_student_classroom_state(p_classroom_id uuid)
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
  select * into v_membership
  from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select s.legacy_id, s.name into v_legacy_id, v_student_name
  from public.students s where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  if not found then raise exception 'Student record not found'; end if;

  select cs.state into v_state
  from public.classrooms c
  join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id;
  if v_state is null then raise exception 'Classroom state is unavailable'; end if;

  v_state := jsonb_set(v_state, '{students}', (
    select coalesce(jsonb_agg(s.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
    where s.value->>'id' = v_legacy_id
  ));
  v_state := jsonb_set(v_state, '{earnings}', (
    select coalesce(jsonb_agg(e.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'earnings', '[]'::jsonb)) e(value)
    where e.value->>'student' = v_student_name
  ));
  v_state := jsonb_set(v_state, '{transfers}', (
    select coalesce(jsonb_agg(t.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'transfers', '[]'::jsonb)) t(value)
    where t.value->>'from' = v_student_name or t.value->>'to' = v_student_name
  ));
  v_state := jsonb_set(v_state, '{requests}', (
    select coalesce(jsonb_agg(r.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'requests', '[]'::jsonb)) r(value)
    where r.value->>'student' = v_student_name
  ));
  v_state := jsonb_set(v_state, '{tickets}', (
    select coalesce(jsonb_agg(t.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'tickets', '[]'::jsonb)) t(value)
    where t.value->>'student' = v_student_name
  ));
  v_state := jsonb_set(v_state, '{jobs}', (
    select coalesce(jsonb_agg(j.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'jobs', '[]'::jsonb)) j(value)
    where j.value->>'employee' = v_student_name
  ));
  v_state := jsonb_set(v_state, '{missions}', (
    select coalesce(jsonb_agg(
      jsonb_set(
        jsonb_set(m.value, '{assigned}', jsonb_build_array(v_student_name)),
        '{progress}', jsonb_build_object(v_student_name, coalesce(m.value->'progress'->v_student_name, '0'::jsonb))
      )
    ), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'missions', '[]'::jsonb)) m(value)
    where coalesce(m.value->'assigned', '[]'::jsonb) @> jsonb_build_array(v_student_name)
  ));

  return v_state;
end;
$$;

grant execute on function public.get_student_classroom_state(uuid) to authenticated;
revoke all on function public.get_student_classroom_state(uuid) from public, anon;
