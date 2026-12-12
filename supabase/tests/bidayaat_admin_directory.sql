-- Run after bidayaat_admin_directory.sql. Fixtures and detail writes roll back.
begin;

insert into auth.users (id, email, raw_user_meta_data, app_metadata)
values
  ('aab10000-0000-4000-8000-000000000001', 'directory-admin@example.invalid', '{"display_name":"Directory Admin"}', '{"role":"content_admin"}'),
  ('aab10000-0000-4000-8000-000000000002', 'directory-student@example.invalid', '{"display_name":"Directory Student"}', '{}')
on conflict (id) do nothing;

set local role anon;
do $$
begin
  assert not has_table_privilege(current_user, 'public.bidayaat_account_details', 'select'), 'Anonymous account-detail access';
  assert not has_function_privilege(current_user, 'public.bidayaat_admin_user_directory()', 'execute'), 'Anonymous directory access';
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aab10000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{}}';
do $$
declare v_count integer; v_denied boolean := false;
begin
  update public.bidayaat_account_details set phone='+97455550000', organisation='Test School'
    where user_id='aab10000-0000-4000-8000-000000000002';
  assert found, 'Student could not update their own directory details';
  select count(*) into v_count from public.bidayaat_account_details;
  assert v_count = 1, 'Student can read another account private details';
  begin
    perform 1 from public.bidayaat_admin_user_directory();
  exception when insufficient_privilege then v_denied := true;
  end;
  assert v_denied, 'Student opened admin user directory';
end;
$$;

set local request.jwt.claims = '{"sub":"aab10000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"content_admin"}}';
do $$
declare v_email text; v_phone text;
begin
  select email, phone into v_email, v_phone
    from public.bidayaat_admin_user_directory()
    where user_id='aab10000-0000-4000-8000-000000000002';
  assert v_email='directory-student@example.invalid', 'Admin directory omitted the registered account email';
  assert v_phone='+97455550000', 'Admin directory omitted saved account details';
  assert not exists (select 1 from public.bidayaat_account_details
    where user_id='aab10000-0000-4000-8000-000000000002'), 'Admin bypassed directory function to query private rows directly';
end;
$$;

rollback;
