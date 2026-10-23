alter table public.classrooms add constraint classrooms_id_owner_unique unique (id, owner_id);
alter table public.classroom_state add column classroom_id uuid references public.classrooms(id) on delete cascade;

update public.classroom_state cs
set classroom_id = (
  select c.id from public.classrooms c
  where c.owner_id = cs.owner_id
  order by c.created_at, c.id
  limit 1
);

alter table public.classroom_state alter column classroom_id set not null;
alter table public.classroom_state drop constraint classroom_state_pkey;
alter table public.classroom_state add constraint classroom_state_pkey primary key (classroom_id);
alter table public.classroom_state add constraint classroom_state_class_owner_fkey
  foreign key (classroom_id, owner_id) references public.classrooms(id, owner_id) on delete cascade;
create index classroom_state_owner_idx on public.classroom_state(owner_id);

drop policy if exists "Users can read their own classroom state" on public.classroom_state;
drop policy if exists "Users can create their own classroom state" on public.classroom_state;
drop policy if exists "Users can update their own classroom state" on public.classroom_state;
drop policy if exists "Users can delete their own classroom state" on public.classroom_state;
revoke insert, update, delete on public.classroom_state from public, anon, authenticated;
grant select on public.classroom_state to authenticated;
create policy "Teachers can read their classroom state"
  on public.classroom_state for select to authenticated
  using (public.is_classroom_teacher(classroom_id));

do $$
declare
  f record;
  v_definition text;
begin
  for f in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosrc ilike '%public.classroom_state%'
  loop
    v_definition := pg_get_functiondef(f.oid);
    v_definition := replace(v_definition, 'cs.owner_id = c.owner_id', 'cs.classroom_id = c.id');
    v_definition := replace(v_definition, 'cs.owner_id=c.owner_id', 'cs.classroom_id=c.id');
    v_definition := replace(v_definition, 'cs.owner_id = v_owner_id', 'cs.classroom_id = p_classroom_id');
    v_definition := replace(v_definition, 'cs.owner_id=v_owner_id', 'cs.classroom_id=p_classroom_id');
    v_definition := replace(v_definition, 'public.classroom_state where owner_id = v_owner_id', 'public.classroom_state where classroom_id = p_classroom_id');
    v_definition := replace(v_definition, 'public.classroom_state where owner_id=v_owner_id', 'public.classroom_state where classroom_id=p_classroom_id');
    v_definition := replace(v_definition, 'insert into public.classroom_state (owner_id, state, updated_at)', 'insert into public.classroom_state (classroom_id, owner_id, state, updated_at)');
    v_definition := replace(v_definition, 'values (v_owner_id, p_state, now())', 'values (p_classroom_id, v_owner_id, p_state, now())');
    v_definition := replace(v_definition, 'on conflict (owner_id) do update set state = excluded.state, updated_at = excluded.updated_at', 'on conflict (classroom_id) do update set owner_id = excluded.owner_id, state = excluded.state, updated_at = excluded.updated_at');

    if position('cs.owner_id' in v_definition) > 0
      or position('public.classroom_state where owner_id' in v_definition) > 0
      or position('on conflict (owner_id)' in v_definition) > 0 then
      raise exception 'Unconverted classroom_state access in function %', f.oid::regprocedure;
    end if;
    execute v_definition;
  end loop;
end;
$$;

do $$
declare
  v_definition text;
  v_oid oid;
begin
  select p.oid into v_oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='ensure_class_invite_codes' and p.pronargs=0;
  v_definition := pg_get_functiondef(v_oid);
  v_definition := regexp_replace(v_definition,
    'select c.id into v_classroom_id\s+from public.classrooms c\s+where c.owner_id = new.owner_id;',
    'v_classroom_id := new.classroom_id;', 'gi');
  if position('new.owner_id' in v_definition) > 0 then raise exception 'Invite-code trigger is not classroom-scoped'; end if;
  execute v_definition;

  select p.oid into v_oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='sync_classroom_market_quotes' and p.pronargs=0;
  v_definition := pg_get_functiondef(v_oid);
  v_definition := regexp_replace(v_definition,
    'select c.id into v_classroom_id\s+from public.classrooms c\s+where c.owner_id = new.owner_id;',
    'v_classroom_id := new.classroom_id;', 'gi');
  if position('new.owner_id' in v_definition) > 0 then raise exception 'Market-quote trigger is not classroom-scoped'; end if;
  execute v_definition;

  select p.oid into v_oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='sync_classroom_missions_from_snapshot' and p.pronargs=0;
  v_definition := pg_get_functiondef(v_oid);
  v_definition := regexp_replace(v_definition,
    'select c.id into v_classroom_id from public.classrooms c where c.owner_id = new.owner_id;',
    'v_classroom_id := new.classroom_id;', 'gi');
  if position('new.owner_id' in v_definition) > 0 then raise exception 'Mission trigger is not classroom-scoped'; end if;
  execute v_definition;
end;
$$;

insert into public.classroom_state(classroom_id, owner_id, state, updated_at)
select c.id, c.owner_id, source.state, source.updated_at
from public.classrooms c
join public.classroom_state source on source.owner_id = c.owner_id
where c.id <> source.classroom_id
on conflict (classroom_id) do nothing;

update public.classroom_state cs
set state = jsonb_set(
  jsonb_set(cs.state, '{missions}', jsonb_build_array(
    jsonb_build_object(
      'title', 'Read for 20 minutes', 'description', '', 'reward', 10, 'checks', 3,
      'assigned', jsonb_build_array('Amira Hassan', 'Omar Ali'),
      'progress', jsonb_build_object('Amira Hassan', 1, 'Omar Ali', 2), 'claimed', '{}'::jsonb
    ),
    jsonb_build_object(
      'title', 'Supabase Mission QA', 'description', 'Verify mission updates persist in Supabase.',
      'reward', 2, 'checks', 1, 'assigned', jsonb_build_array('Share Buyer QA'),
      'progress', jsonb_build_object('Share Buyer QA', 1),
      'claimed', jsonb_build_object('Share Buyer QA', true)
    )
  ), true),
  '{students}', (
    select coalesce(jsonb_agg(case when student.value->>'id' = 's53618da9-3f83-4093-a06a-eac746f17d4e'
      then jsonb_set(student.value, '{coins}', '2'::jsonb, true) else student.value end order by student.ordinality), '[]'::jsonb)
    from jsonb_array_elements(coalesce(cs.state->'students', '[]'::jsonb)) with ordinality student(value, ordinality)
  ), true
), updated_at = now()
where cs.classroom_id = '281318e3-36be-4797-b141-cedd672789fa';

update public.classroom_state cs
set state = jsonb_set(cs.state, '{missions}', '[]'::jsonb, true), updated_at = now()
where cs.classroom_id = 'df602467-8d0b-4e2d-8a4a-f39f45c6b2e2';
