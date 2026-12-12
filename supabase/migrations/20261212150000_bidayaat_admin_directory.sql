-- Private account details for the administrator directory.
-- The public profile table intentionally remains limited to student display names.
create table if not exists public.bidayaat_account_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Learner' check (length(trim(full_name)) between 1 and 100),
  phone text not null default '',
  phone_country text not null default '',
  organisation text not null default '',
  location text not null default '',
  bio text not null default '',
  avatar text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.bidayaat_account_details enable row level security;
revoke all on public.bidayaat_account_details from public, anon, authenticated;
grant select on public.bidayaat_account_details to authenticated;
grant insert (user_id, full_name, phone, phone_country, organisation, location, bio, avatar),
  update (full_name, phone, phone_country, organisation, location, bio, avatar, updated_at)
  on public.bidayaat_account_details to authenticated;

create policy "Users can read their own private account details"
  on public.bidayaat_account_details for select to authenticated
  using (user_id = (select bidayaat_private.account_id()));
create policy "Users can insert their own private account details"
  on public.bidayaat_account_details for insert to authenticated
  with check (user_id = (select bidayaat_private.account_id()));
create policy "Users can update their own private account details"
  on public.bidayaat_account_details for update to authenticated
  using (user_id = (select bidayaat_private.account_id()))
  with check (user_id = (select bidayaat_private.account_id()));

create or replace function public.bidayaat_track_account_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_anonymous then return new; end if;
  insert into public.bidayaat_account_details(user_id, full_name)
  values (
    new.id,
    coalesce(nullif(left(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name')), 100), ''), 'Learner')
  )
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    updated_at = now();
  return new;
end;
$$;
revoke all on function public.bidayaat_track_account_details() from public, anon, authenticated;
create trigger bidayaat_track_account_details
  after insert or update of raw_user_meta_data, is_anonymous on auth.users
  for each row execute function public.bidayaat_track_account_details();

insert into public.bidayaat_account_details(user_id, full_name)
select id,
  coalesce(nullif(left(trim(coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'display_name')), 100), ''), 'Learner')
from auth.users
where not is_anonymous
on conflict (user_id) do nothing;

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
      coalesce((select string_agg(i.name, ', ' order by i.name)
        from public.bidayaat_institution_members m
        join public.bidayaat_institutions i on i.id = m.institution_id
        where m.user_id = u.id), ''),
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
