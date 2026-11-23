create schema bidayaat_private;
revoke all on schema bidayaat_private from public, anon, authenticated;
grant usage on schema bidayaat_private to authenticated;

create table public.bidayaat_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.bidayaat_institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.bidayaat_institution_members (
  institution_id uuid not null references public.bidayaat_institutions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('institution_admin', 'educator', 'student')),
  created_at timestamptz not null default now(),
  primary key (institution_id, user_id),
  unique (user_id)
);

create table public.bidayaat_institution_invites (
  institution_id uuid not null references public.bidayaat_institutions (id) on delete cascade,
  target_role text not null check (target_role in ('educator', 'student')),
  code text not null unique check (length(code) between 12 and 32),
  created_at timestamptz not null default now(),
  primary key (institution_id, target_role)
);

create table public.bidayaat_case_studies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  title text not null check (length(trim(title)) between 1 and 100),
  topic text not null check (length(trim(topic)) between 1 and 80),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  order_index integer not null default 0 check (order_index >= 0),
  is_published boolean not null default false,
  content jsonb not null check ((
    jsonb_typeof(content) = 'object'
    and jsonb_typeof(content->'story') = 'string'
    and length(content->>'story') between 1 and 2400
    and jsonb_typeof(content->'prompt') = 'string'
    and length(content->>'prompt') between 1 and 240
    and case
      when jsonb_typeof(content->'choices') = 'array'
      then jsonb_array_length(content->'choices') between 2 and 5
      else false
    end
  ) is true),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bidayaat_case_published_idx on public.bidayaat_case_studies (is_published, difficulty, order_index);

create table public.bidayaat_learner_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hook_completed boolean not null default false,
  hook_choice text check (hook_choice is null or hook_choice in ('a', 'b')),
  familiarity integer check (familiarity is null or familiarity between 0 and 10),
  level text check (level is null or level in ('beginner', 'intermediate', 'advanced')),
  current_case text,
  updated_at timestamptz not null default now()
);

create table public.bidayaat_case_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  case_id uuid not null references public.bidayaat_case_studies (id) on delete cascade,
  selected_choice_id text not null check (length(selected_choice_id) between 1 and 80),
  is_completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, case_id),
  check ((is_completed and completed_at is not null) or not is_completed)
);

create index bidayaat_progress_user_idx on public.bidayaat_case_progress (user_id, is_completed);
create index bidayaat_progress_case_idx on public.bidayaat_case_progress (case_id, user_id);

-- The legacy demo uses Supabase anonymous Auth, which also receives the authenticated role.
create function bidayaat_private.account_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select case when auth.jwt()->>'is_anonymous' is distinct from 'true' then auth.uid() end;
$$;

revoke all on function bidayaat_private.account_id() from public, anon, authenticated;
grant execute on function bidayaat_private.account_id() to authenticated;

create function bidayaat_private.has_institution_role(p_institution_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bidayaat_institution_members m
    where m.institution_id = p_institution_id
      and m.user_id = (select bidayaat_private.account_id())
      and m.role = any(p_roles)
  );
$$;

create function bidayaat_private.is_content_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select bidayaat_private.account_id() is not null
    and coalesce((select auth.jwt()->'app_metadata'->>'role') = 'content_admin', false);
$$;

create function bidayaat_private.has_student_membership()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bidayaat_institution_members m
    where m.user_id = (select bidayaat_private.account_id()) and m.role = 'student'
  );
$$;

create function bidayaat_private.can_view_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bidayaat_institution_members staff
    join public.bidayaat_institution_members learner
      on learner.institution_id = staff.institution_id
    where staff.user_id = (select bidayaat_private.account_id())
      and staff.role in ('institution_admin', 'educator')
      and learner.user_id = p_user_id
      and learner.role = 'student'
  );
$$;

revoke all on function bidayaat_private.has_institution_role(uuid, text[]) from public, anon, authenticated;
revoke all on function bidayaat_private.is_content_admin() from public, anon, authenticated;
revoke all on function bidayaat_private.has_student_membership() from public, anon, authenticated;
revoke all on function bidayaat_private.can_view_profile(uuid) from public, anon, authenticated;
grant execute on function bidayaat_private.has_institution_role(uuid, text[]) to authenticated;
grant execute on function bidayaat_private.is_content_admin() to authenticated;
grant execute on function bidayaat_private.has_student_membership() to authenticated;
grant execute on function bidayaat_private.can_view_profile(uuid) to authenticated;

alter table public.bidayaat_profiles enable row level security;
alter table public.bidayaat_institutions enable row level security;
alter table public.bidayaat_institution_members enable row level security;
alter table public.bidayaat_institution_invites enable row level security;
alter table public.bidayaat_case_studies enable row level security;
alter table public.bidayaat_learner_state enable row level security;
alter table public.bidayaat_case_progress enable row level security;

revoke all on public.bidayaat_profiles, public.bidayaat_institutions, public.bidayaat_institution_members,
  public.bidayaat_institution_invites, public.bidayaat_case_studies, public.bidayaat_learner_state,
  public.bidayaat_case_progress from public, anon, authenticated;

grant select on public.bidayaat_profiles to authenticated;
grant update (display_name) on public.bidayaat_profiles to authenticated;
grant select on public.bidayaat_institutions, public.bidayaat_institution_members to authenticated;
grant select on public.bidayaat_institution_invites to authenticated;
grant select, insert, update on public.bidayaat_case_studies to authenticated;
grant select, insert, update on public.bidayaat_learner_state to authenticated;
grant select, insert, update on public.bidayaat_case_progress to authenticated;

create policy "Users and their school staff can read profiles"
  on public.bidayaat_profiles for select to authenticated
  using (user_id = (select bidayaat_private.account_id()) or (select bidayaat_private.can_view_profile(user_id)));
create policy "Users can update their own display name"
  on public.bidayaat_profiles for update to authenticated
  using (user_id = (select bidayaat_private.account_id()))
  with check (user_id = (select bidayaat_private.account_id()));

create policy "Members can read their institution"
  on public.bidayaat_institutions for select to authenticated
  using ((select bidayaat_private.has_institution_role(id, array['institution_admin', 'educator', 'student'])));
create policy "Members can read their own membership and institution staff can read the roster"
  on public.bidayaat_institution_members for select to authenticated
  using (user_id = (select bidayaat_private.account_id()) or (select bidayaat_private.has_institution_role(institution_id, array['institution_admin', 'educator'])));
create policy "Institution staff can read invite codes"
  on public.bidayaat_institution_invites for select to authenticated
  using ((select bidayaat_private.has_institution_role(institution_id, array['institution_admin', 'educator'])));

create policy "Signed in users can read published cases"
  on public.bidayaat_case_studies for select to authenticated
  using ((select bidayaat_private.account_id()) is not null
    and (is_published or (select bidayaat_private.is_content_admin())));
create policy "Bidayaat content admins can create cases"
  on public.bidayaat_case_studies for insert to authenticated
  with check ((select bidayaat_private.is_content_admin()) and created_by = (select bidayaat_private.account_id()));
create policy "Bidayaat content admins can update cases"
  on public.bidayaat_case_studies for update to authenticated
  using ((select bidayaat_private.is_content_admin()))
  with check ((select bidayaat_private.is_content_admin()));

create policy "Learners can read their own path state"
  on public.bidayaat_learner_state for select to authenticated
  using (user_id = (select bidayaat_private.account_id()));
create policy "Learners can create their own path state"
  on public.bidayaat_learner_state for insert to authenticated
  with check (user_id = (select bidayaat_private.account_id()) and (select bidayaat_private.has_student_membership()));
create policy "Learners can update their own path state"
  on public.bidayaat_learner_state for update to authenticated
  using (user_id = (select bidayaat_private.account_id()) and (select bidayaat_private.has_student_membership()))
  with check (user_id = (select bidayaat_private.account_id()) and (select bidayaat_private.has_student_membership()));

create policy "Learners can read their own case progress"
  on public.bidayaat_case_progress for select to authenticated
  using (user_id = (select bidayaat_private.account_id()));
create policy "Learners can record their own case completion"
  on public.bidayaat_case_progress for insert to authenticated
  with check (
    user_id = (select bidayaat_private.account_id()) and (select bidayaat_private.has_student_membership())
    and exists (select 1 from public.bidayaat_case_studies c
      where c.id = case_id and c.is_published
        and c.content->'choices' @> jsonb_build_array(jsonb_build_object('id', selected_choice_id)))
  );
create policy "Learners can update their own case completion"
  on public.bidayaat_case_progress for update to authenticated
  using (user_id = (select bidayaat_private.account_id()) and (select bidayaat_private.has_student_membership()))
  with check (
    user_id = (select bidayaat_private.account_id()) and (select bidayaat_private.has_student_membership())
    and exists (select 1 from public.bidayaat_case_studies c
      where c.id = case_id and c.is_published
        and c.content->'choices' @> jsonb_build_array(jsonb_build_object('id', selected_choice_id)))
  );

create function public.bidayaat_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_anonymous then return new; end if;
  insert into public.bidayaat_profiles (user_id, display_name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'display_name'), 100), ''), 'Learner'))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger bidayaat_on_auth_user_created
  after insert or update of is_anonymous on auth.users
  for each row execute function public.bidayaat_handle_new_user();

insert into public.bidayaat_profiles (user_id, display_name)
select id, coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'), 100), ''), 'Learner')
from auth.users
where not is_anonymous
on conflict (user_id) do nothing;

create function public.bidayaat_institution_roster(p_institution_id uuid)
returns table (display_name text, completed bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not bidayaat_private.has_institution_role(p_institution_id, array['institution_admin', 'educator']) then
    raise exception 'Institution staff access required.' using errcode = '42501';
  end if;
  return query
    select p.display_name, count(progress.case_id)
    from public.bidayaat_institution_members m
    join public.bidayaat_profiles p on p.user_id = m.user_id
    left join public.bidayaat_case_progress progress on progress.user_id = m.user_id and progress.is_completed
    where m.institution_id = p_institution_id and m.role = 'student'
    group by m.user_id, p.display_name, m.created_at
    order by m.created_at, m.user_id;
end;
$$;

create function public.bidayaat_create_institution(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := bidayaat_private.account_id();
  v_institution_id uuid;
begin
  if v_user_id is null then raise exception 'Sign in before creating an institution.'; end if;
  if p_name is null or length(trim(p_name)) not between 2 and 120 then
    raise exception 'Enter an institution name between 2 and 120 characters.';
  end if;
  perform 1 from auth.users where id = v_user_id for no key update;
  select i.id into v_institution_id
  from public.bidayaat_institution_members m
  join public.bidayaat_institutions i on i.id = m.institution_id
  where m.user_id = v_user_id and m.role = 'institution_admin' and i.name = trim(p_name);
  if found then return v_institution_id; end if;
  if exists (select 1 from public.bidayaat_institution_members where user_id = v_user_id) then
    raise exception 'This account already belongs to an institution.';
  end if;
  insert into public.bidayaat_institutions (name, created_by) values (trim(p_name), v_user_id) returning id into v_institution_id;
  insert into public.bidayaat_institution_members (institution_id, user_id, role) values (v_institution_id, v_user_id, 'institution_admin');
  insert into public.bidayaat_institution_invites (institution_id, target_role, code)
    values (v_institution_id, 'student', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))),
           (v_institution_id, 'educator', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)));
  return v_institution_id;
end;
$$;

create function public.bidayaat_join_institution(p_code text)
returns table (institution_id uuid, role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := bidayaat_private.account_id();
  v_invite public.bidayaat_institution_invites%rowtype;
  v_membership public.bidayaat_institution_members%rowtype;
begin
  if v_user_id is null then raise exception 'Sign in before joining an institution.'; end if;
  if nullif(trim(p_code), '') is null or length(trim(p_code)) > 32 then raise exception 'Enter a valid invite code.'; end if;
  perform 1 from auth.users where id = v_user_id for no key update;
  select * into v_invite from public.bidayaat_institution_invites i where i.code = upper(trim(p_code)) for share;
  if not found then raise exception 'That invite code was not found. Check it with your school.'; end if;
  select * into v_membership from public.bidayaat_institution_members m where m.user_id = v_user_id;
  if found then
    if v_membership.institution_id <> v_invite.institution_id or v_membership.role <> v_invite.target_role then
      raise exception 'This account already belongs to an institution.';
    end if;
  else
    insert into public.bidayaat_institution_members (institution_id, user_id, role)
      values (v_invite.institution_id, v_user_id, v_invite.target_role);
  end if;
  if v_invite.target_role = 'student' then
    insert into public.bidayaat_learner_state (user_id) values (v_user_id) on conflict (user_id) do nothing;
  end if;
  return query select v_invite.institution_id, v_invite.target_role;
end;
$$;

create function public.bidayaat_rotate_invites(p_institution_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not bidayaat_private.has_institution_role(p_institution_id, array['institution_admin']) then raise exception 'Institution admin access required.'; end if;
  insert into public.bidayaat_institution_invites (institution_id, target_role, code)
    values (p_institution_id, 'student', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))),
           (p_institution_id, 'educator', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)))
  on conflict (institution_id, target_role) do update set code = excluded.code, created_at = now();
end;
$$;

revoke all on function public.bidayaat_handle_new_user() from public, anon, authenticated;
revoke all on function public.bidayaat_institution_roster(uuid) from public, anon;
grant execute on function public.bidayaat_institution_roster(uuid) to authenticated;
revoke all on function public.bidayaat_create_institution(text) from public, anon;
revoke all on function public.bidayaat_join_institution(text) from public, anon;
revoke all on function public.bidayaat_rotate_invites(uuid) from public, anon;
grant execute on function public.bidayaat_create_institution(text) to authenticated;
grant execute on function public.bidayaat_join_institution(text) to authenticated;
grant execute on function public.bidayaat_rotate_invites(uuid) to authenticated;

insert into public.bidayaat_case_studies (slug, title, topic, difficulty, order_index, is_published, content) values
('diversification-first', 'One company or three?', 'Diversification', 'beginner', 1, true, $$
{"minutes":4,"story":"A new materials company has a promising product, while a bank and a telecom provider have different sources of revenue. You have QAR 1,000 for this practice round. A fictional shipping delay now affects the materials company.","prompt":"How would you spread your practice investment?","companies":[{"name":"Dune Materials","symbol":"DMT","sector":"Materials","price":"QAR 12.40","change":-12,"chart":[38,48,43,58,51,67,52,38]},{"name":"Harbor Bank","symbol":"HBK","sector":"Banking","price":"QAR 18.20","change":4,"chart":[32,38,36,41,44,43,48,50]},{"name":"Sail Telecom","symbol":"STL","sector":"Telecom","price":"QAR 9.75","change":2,"chart":[34,36,39,38,42,44,45,48]}],"data":[["Starting balance","QAR 1,000"],["Market event","Shipping delay"],["Company sectors","3 different sectors"]],"choices":[{"id":"one","title":"Put it all into Dune Materials","detail":"One company, one set of risks.","value":820,"explanation":"The fictional shipping delay reduced the materials company’s value. Holding one company meant your whole practice balance followed that move.","alternative":"If you had spread the QAR 1,000 across the bank, telecom, and materials companies, the other two fictional prices softened the drop."},{"id":"spread","title":"Spread it across all three","detail":"Each company has a different business.","value":972,"explanation":"The shipping delay still affected Dune Materials, but the fictional bank and telecom prices moved differently. Spreading the investment changed how much of your practice balance followed one event.","alternative":"If all QAR 1,000 had gone into Dune Materials, the same fictional delay would have affected the full balance."}]}
$$::jsonb),
('sector-signals', 'A sector can move together', 'Sectors and market events', 'intermediate', 2, true, $$
{"minutes":5,"story":"A new regulation raises operating costs for Qatar’s fictional transport sector. You already hold shares in two transport companies. A third company in the same sector is available in the practice market.","prompt":"What would you do before adding another transport company?","companies":[{"name":"Gulf Transit","symbol":"GTR","sector":"Transport","price":"QAR 16.10","change":-7,"chart":[57,53,61,56,49,54,43,39]},{"name":"Coast Cargo","symbol":"CCG","sector":"Transport","price":"QAR 8.65","change":-5,"chart":[62,55,58,51,53,45,43,40]},{"name":"Palm Foods","symbol":"PFD","sector":"Consumer goods","price":"QAR 11.30","change":1,"chart":[33,36,34,40,38,43,44,46]}],"data":[["Current holdings","2 transport companies"],["New information","Higher sector costs"],["Practice cash","QAR 500"]],"choices":[{"id":"add-sector","title":"Add the third transport company","detail":"All three holdings now share this sector exposure.","value":460,"explanation":"In this fictional case, the same cost change affected several transport companies. Owning different company names did not remove the shared sector exposure.","alternative":"A company from another sector followed a different fictional price path in this scenario."},{"id":"compare-sectors","title":"Compare companies in another sector","detail":"Look at the business exposure before choosing.","value":510,"explanation":"The fictional consumer company was not directly affected by the transport cost change. Comparing sectors made the shared exposure in the existing holdings easier to see.","alternative":"Adding another transport company would have kept more of the practice portfolio tied to the same sector event."}]}
$$::jsonb),
('conflicting-signals', 'Strong sales, rising costs', 'Reading company information', 'advanced', 3, true, $$
{"minutes":7,"story":"A listed company reports higher revenue, but its operating costs and borrowing expenses have risen too. The wider fictional market is uncertain. You have QAR 2,000 in virtual cash and one afternoon to decide what to do.","prompt":"Which action fits the evidence you have?","companies":[{"name":"Northstar Devices","symbol":"NSD","sector":"Technology","price":"QAR 24.80","change":-3,"chart":[42,48,54,58,52,62,55,51]},{"name":"Regional benchmark","symbol":"RBX","sector":"Benchmark","price":"QAR 103.20","change":-1,"chart":[44,46,43,48,46,49,47,46]}],"data":[["Revenue growth","+14%"],["Operating costs","+19%"],["Borrowing costs","Rising"],["Virtual cash","QAR 2,000"]],"choices":[{"id":"buy","title":"Buy now","detail":"Revenue is growing, but costs are growing faster.","value":1880,"explanation":"In this predefined fictional path, higher costs and borrowing expenses outweighed the revenue increase. Revenue growth alone did not describe the full financial picture.","alternative":"Waiting would have kept the virtual cash available while the case revealed more information."},{"id":"wait","title":"Wait for the next report","detail":"Keep the virtual cash while you compare the signals.","value":2000,"explanation":"The case has not established that the company will grow profitably. Waiting kept your virtual cash unchanged while leaving the decision open for more evidence.","alternative":"Buying now would have exposed the virtual balance to the fictional price path that followed the report."},{"id":"benchmark","title":"Compare with the benchmark","detail":"Check whether the move is company-specific or wider.","value":1980,"explanation":"The benchmark added context: some of the movement reflected the broader fictional market, while the company’s rising costs remained specific evidence to weigh.","alternative":"Focusing only on the company could miss that the wider market was also moving."}]}
$$::jsonb)
on conflict (slug) do nothing;
