create or replace function public.join_classroom_as_student(p_join_code text)
returns table (classroom_id uuid, student_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_classroom_id uuid;
  v_student_id uuid;
  v_student_name text;
  v_existing_student_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select i.classroom_id, i.student_id, s.name
    into v_classroom_id, v_student_id, v_student_name
  from public.student_invite_codes i
  join public.students s on s.id = i.student_id
  where i.join_code = upper(trim(p_join_code));
  if v_student_id is null then raise exception 'Join code is invalid'; end if;

  select m.student_id into v_existing_student_id
  from public.classroom_memberships m
  where m.classroom_id = v_classroom_id and m.user_id = v_user_id;
  if found and v_existing_student_id is distinct from v_student_id then
    raise exception 'This account is already linked to another student in this class';
  end if;

  insert into public.classroom_memberships as membership (classroom_id, user_id, role, student_id, display_name)
  values (v_classroom_id, v_user_id, 'student', v_student_id, v_student_name)
  on conflict on constraint classroom_memberships_pkey do nothing;

  return query select v_classroom_id, v_student_id;
end;
$$;

grant execute on function public.join_classroom_as_student(text) to authenticated;
revoke all on function public.join_classroom_as_student(text) from public, anon;
