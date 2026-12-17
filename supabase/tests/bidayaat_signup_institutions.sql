-- Signup institution attribution stays private, while institution names are public dropdown options.
begin;

insert into auth.users (id, email, raw_user_meta_data, app_metadata, email_confirmed_at)
values
  ('aab20000-0000-4000-8000-000000000001', 'signup-directory-admin@example.invalid', '{}', '{"role":"content_admin"}', now()),
  ('aab20000-0000-4000-8000-000000000002', 'signup-directory-student@example.invalid', '{"display_name":"Directory Student"}', '{}', now())
on conflict (id) do nothing;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aab20000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"content_admin"}}';
select public.bidayaat_admin_add_signup_institution('Northstar Learning Centre');

reset role;
insert into auth.users (id, email, raw_user_meta_data, app_metadata, email_confirmed_at)
values ('aab20000-0000-4000-8000-000000000003', 'signup-attributed@example.invalid',
  '{"display_name":"Signup Learner","bidayaat_signup_institution_id":"' ||
    (select id::text from public.bidayaat_signup_institutions where name='Northstar Learning Centre') || '"}', '{}', now());

set local role anon;
do $$
begin
  assert exists (select 1 from public.bidayaat_signup_institution_options() where name='Northstar Learning Centre'),
    'Signup institution options are not public';
  assert not has_table_privilege(current_user, 'public.bidayaat_signup_institutions', 'select'),
    'Anonymous users can query the institution table directly';
  assert not has_function_privilege(current_user, 'public.bidayaat_admin_add_signup_institution(text)', 'execute'),
    'Anonymous users can add institutions';
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aab20000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{}}';
do $$
declare v_denied boolean := false;
begin
  begin
    perform public.bidayaat_admin_add_signup_institution('Learner Added School');
  exception when insufficient_privilege then v_denied := true;
  end;
  assert v_denied, 'A normal user added a signup institution';
  assert not has_column_privilege(current_user, 'public.bidayaat_account_details', 'signup_institution_id', 'UPDATE'),
    'A normal user can change their signup institution';
  assert (select signup_institution_id is null from public.bidayaat_account_details where user_id='aab20000-0000-4000-8000-000000000002'),
    'Unselected account unexpectedly received an institution';
end;
$$;

set local request.jwt.claims = '{"sub":"aab20000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"content_admin"}}';
do $$
declare v_institutions text;
begin
  select institutions into v_institutions from public.bidayaat_admin_user_directory()
    where user_id='aab20000-0000-4000-8000-000000000003';
  assert v_institutions='Northstar Learning Centre', 'Admin directory omitted the signup institution';
  assert not exists (select 1 from public.bidayaat_institution_members where user_id='aab20000-0000-4000-8000-000000000003'),
    'Signup institution selection incorrectly enrolled the learner into an institution workspace';
  assert not exists (select 1 from public.bidayaat_account_details where user_id='aab20000-0000-4000-8000-000000000003'),
    'Admin bypassed the protected account directory';
end;
$$;

rollback;
