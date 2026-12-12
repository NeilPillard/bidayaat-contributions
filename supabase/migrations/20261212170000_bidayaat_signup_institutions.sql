-- Public signup directory and private account-level institution attribution.
create table public.bidayaat_signup_institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create unique index bidayaat_signup_institutions_name_lower_idx
  on public.bidayaat_signup_institutions (lower(name));

alter table public.bidayaat_signup_institutions enable row level security;
revoke all on public.bidayaat_signup_institutions from public, anon, authenticated;

alter table public.bidayaat_account_details
  add column signup_institution_id uuid references public.bidayaat_signup_institutions(id) on delete set null;

create or replace function public.bidayaat_track_account_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_institution_id uuid;
begin
  if new.is_anonymous then return new; end if;
  v_institution_id := nullif(new.raw_user_meta_data->>'bidayaat_signup_institution_id', '')::uuid;
  if v_institution_id is not null and not exists (
    select 1 from public.bidayaat_signup_institutions where id = v_institution_id
  ) then
    raise exception 'Choose an institution from the signup list.' using errcode = '22023';
  end if;
  insert into public.bidayaat_account_details(user_id, full_name, signup_institution_id)
  values (
    new.id,
    coalesce(nullif(left(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name')), 100), ''), 'Learner'),
    v_institution_id
  )
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    signup_institution_id = coalesce(excluded.signup_institution_id, public.bidayaat_account_details.signup_institution_id),
    updated_at = now();
  return new;
end;
$$;

create function public.bidayaat_signup_institution_options()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.name
  from public.bidayaat_signup_institutions i
  order by lower(i.name), i.name;
$$;
revoke all on function public.bidayaat_signup_institution_options() from public, authenticated;
grant execute on function public.bidayaat_signup_institution_options() to anon, authenticated;

create function public.bidayaat_admin_add_signup_institution(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_id uuid;
begin
  if not bidayaat_private.is_content_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  if length(v_name) < 2 or length(v_name) > 120 or v_name ~ '[[:cntrl:]]' then
    raise exception 'Enter an institution name between 2 and 120 characters.' using errcode = '22023';
  end if;
  insert into public.bidayaat_signup_institutions(name, created_by)
    values (v_name, bidayaat_private.account_id())
    on conflict (lower(name)) do nothing
    returning id into v_id;
  if v_id is null then
    raise exception 'That institution is already on the list.' using errcode = '23505';
  end if;
  return v_id;
end;
$$;
revoke all on function public.bidayaat_admin_add_signup_institution(text) from public, anon, authenticated;
grant execute on function public.bidayaat_admin_add_signup_institution(text) to authenticated;

create or replace function public.bidayaat_admin_user_directory()
returns table (
  user_id uuid,
  email text,
  full_name text,
  phone text,
  phone_country text,
  organisation text,
  location text,
  bio text,
  avatar text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  learning_level text,
  institutions text,
  completed_cases bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not bidayaat_private.is_content_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, d.full_name, d.phone, d.phone_country,
      d.organisation, d.location, d.bio, d.avatar, u.created_at, u.last_sign_in_at,
      ls.level,
      coalesce((
        select string_agg(selected.name, ', ' order by selected.name)
        from (
          select i.name from public.bidayaat_signup_institutions i where i.id = d.signup_institution_id
          union
          select i.name from public.bidayaat_institution_members m
          join public.bidayaat_institutions i on i.id = m.institution_id
          where m.user_id = u.id
        ) selected
      ), ''),
      (select count(*) from public.bidayaat_case_progress p where p.user_id = u.id and p.is_completed)
    from auth.users u
    join public.bidayaat_account_details d on d.user_id = u.id
    left join public.bidayaat_learner_state ls on ls.user_id = u.id
    where not u.is_anonymous
    order by u.created_at desc, u.id;
end;
$$;
revoke all on function public.bidayaat_admin_user_directory() from public, anon, authenticated;
grant execute on function public.bidayaat_admin_user_directory() to authenticated;
