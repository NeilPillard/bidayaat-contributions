create function public.add_classroom_student_with_id(
  p_classroom_id uuid,
  p_name text,
  p_starting_balance numeric default 0,
  p_legacy_id text default null
)
returns table (student_id uuid, join_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_join_code text;
  v_legacy_id text := coalesce(nullif(trim(p_legacy_id), ''), 'student-' || replace(gen_random_uuid()::text, '-', ''));
begin
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if nullif(trim(p_name), '') is null then raise exception 'Student name is required'; end if;
  if p_starting_balance is null or p_starting_balance < 0 then raise exception 'Starting balance must be zero or more'; end if;

  insert into public.students (classroom_id, legacy_id, name, balance)
  values (p_classroom_id, v_legacy_id, trim(p_name), p_starting_balance)
  returning id into v_student_id;

  insert into public.student_invite_codes (student_id, classroom_id)
  values (v_student_id, p_classroom_id)
  returning student_invite_codes.join_code into v_join_code;

  return query select v_student_id, v_join_code;
end;
$$;

grant execute on function public.add_classroom_student_with_id(uuid, text, numeric, text) to authenticated;
revoke all on function public.add_classroom_student_with_id(uuid, text, numeric, text) from public, anon;
