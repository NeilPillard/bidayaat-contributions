create function public.get_classroom_transfer_recipients(p_classroom_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_result jsonb;
begin
  select m.* into v_membership
  from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', s.legacy_id, 'name', s.name) order by s.name), '[]'::jsonb)
  into v_result
  from public.students s
  where s.classroom_id = p_classroom_id and s.id <> v_membership.student_id;

  return v_result;
end;
$$;

grant execute on function public.get_classroom_transfer_recipients(uuid) to authenticated;
revoke all on function public.get_classroom_transfer_recipients(uuid) from public, anon;
