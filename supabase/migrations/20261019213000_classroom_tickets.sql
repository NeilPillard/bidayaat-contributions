create table public.classroom_tickets (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 160),
  quantity integer not null default 1 check (quantity between 1 and 1000),
  status text not null default 'Assigned' check (status in ('Assigned', 'Redeemed', 'Cancelled')),
  created_at timestamptz not null default now()
);

create index classroom_tickets_class_student_idx
  on public.classroom_tickets (classroom_id, student_id, created_at desc);

alter table public.classroom_tickets enable row level security;
revoke all on public.classroom_tickets from public, anon, authenticated;
grant select on public.classroom_tickets to authenticated;

create policy "Teachers and ticket owners can read classroom tickets"
  on public.classroom_tickets for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_tickets.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = classroom_tickets.student_id
    )
  );

create function public.assign_classroom_ticket(
  p_classroom_id uuid,
  p_student_legacy_id text,
  p_name text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_student public.students%rowtype;
  v_ticket public.classroom_tickets%rowtype;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if p_name is null or length(trim(p_name)) not between 1 and 160 then raise exception 'Ticket name must be between 1 and 160 characters'; end if;
  if p_quantity is null or p_quantity not between 1 and 1000 then raise exception 'Ticket quantity must be between 1 and 1000'; end if;

  select s.* into v_student from public.students s
  where s.classroom_id = p_classroom_id and s.legacy_id = p_student_legacy_id;
  if not found then raise exception 'Student not found in this classroom'; end if;

  insert into public.classroom_tickets (
    classroom_id, student_id, created_by, name, quantity, status
  ) values (
    p_classroom_id, v_student.id, v_user_id, trim(p_name), p_quantity, 'Assigned'
  ) returning * into v_ticket;

  return jsonb_build_object(
    'id', v_ticket.id,
    'student_id', v_student.id,
    'student', v_student.name,
    'name', v_ticket.name,
    'quantity', v_ticket.quantity,
    'status', v_ticket.status,
    'created_at', v_ticket.created_at
  );
end;
$$;

grant execute on function public.assign_classroom_ticket(uuid, text, text, integer) to authenticated;
revoke all on function public.assign_classroom_ticket(uuid, text, text, integer) from public, anon;

-- Preserve legacy assignments created before the normalized ticket store.
insert into public.classroom_tickets (
  classroom_id, student_id, created_by, name, quantity, status
)
select c.id,
       s.id,
       c.owner_id,
       left(trim(t.value->>'name'), 160),
       case when coalesce(t.value->>'quantity', '') ~ '^[0-9]+$'
         then greatest(1, least(1000, (t.value->>'quantity')::integer)) else 1 end,
       case when t.value->>'status' in ('Assigned', 'Redeemed', 'Cancelled') then t.value->>'status' else 'Assigned' end
from public.classrooms c
join public.classroom_state cs on cs.owner_id = c.owner_id
cross join lateral jsonb_array_elements(coalesce(cs.state->'tickets', '[]'::jsonb)) t(value)
join public.students s on s.classroom_id = c.id and s.name = t.value->>'student'
where length(trim(coalesce(t.value->>'name', ''))) between 1 and 160;
