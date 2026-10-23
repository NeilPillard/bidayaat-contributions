create function public.ensure_class_invite_codes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_classroom_id uuid;
begin
  select c.id into v_classroom_id from public.classrooms c where c.owner_id = new.owner_id;
  if v_classroom_id is not null then
    insert into public.student_invite_codes (student_id, classroom_id)
    select s.id, s.classroom_id
    from public.students s
    where s.classroom_id = v_classroom_id
    on conflict (student_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger classroom_state_invite_codes
after insert or update on public.classroom_state
for each row execute function public.ensure_class_invite_codes();
