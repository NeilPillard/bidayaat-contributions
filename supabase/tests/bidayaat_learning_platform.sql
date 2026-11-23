-- Run after applying the learning platform migration. Fixtures roll back.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('98b10000-0000-4000-8000-000000000001', 'admin-a@example.invalid', '{"display_name":"Admin A"}'),
  ('98b10000-0000-4000-8000-000000000002', 'student-a@example.invalid', '{"display_name":"Student A"}'),
  ('98b10000-0000-4000-8000-000000000003', 'admin-b@example.invalid', '{"display_name":"Admin B"}'),
  ('98b10000-0000-4000-8000-000000000004', 'editor@example.invalid', '{}');

insert into auth.users (id, is_anonymous)
values ('98b10000-0000-4000-8000-000000000005', true);

do $$
begin
  assert not exists (select 1 from public.bidayaat_profiles
    where user_id = '98b10000-0000-4000-8000-000000000005'), 'Legacy anonymous account got a profile';
end;
$$;

set local role anon;
do $$
begin
  assert not has_table_privilege(current_user, 'public.bidayaat_profiles', 'select'), 'Anonymous profile access';
  assert not has_function_privilege(current_user, 'public.bidayaat_institution_roster(uuid)', 'execute'), 'Anonymous roster access';
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000005","role":"authenticated","is_anonymous":true}';
do $$
begin
  assert not exists (select 1 from public.bidayaat_case_studies), 'Anonymous Auth session can read cases';
  begin
    perform public.bidayaat_create_institution('Unauthorized school');
    raise exception 'Anonymous Auth session created an institution' using errcode = 'XX000';
  exception when raise_exception then null;
  end;
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare
  school_id uuid := public.bidayaat_create_institution('SQL test school A');
begin
  assert school_id = public.bidayaat_create_institution('SQL test school A'), 'Institution creation did not retry safely';
  perform set_config('bidayaat_test.school_a', school_id::text, true);
  perform set_config('bidayaat_test.invite_a',
    (select code from public.bidayaat_institution_invites where institution_id = school_id and target_role = 'student'), true);
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare
  school_id uuid := public.bidayaat_create_institution('SQL test school B');
begin
  perform set_config('bidayaat_test.invite_b',
    (select code from public.bidayaat_institution_invites where institution_id = school_id and target_role = 'student'), true);
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  school_id uuid := current_setting('bidayaat_test.school_a')::uuid;
  invite text := current_setting('bidayaat_test.invite_a');
  practice_case uuid := (select id from public.bidayaat_case_studies where slug = 'diversification-first');
begin
  assert (select display_name from public.bidayaat_profiles where user_id = auth.uid()) = 'Student A', 'Student profile was not created';
  assert (select institution_id from public.bidayaat_join_institution(lower(invite))) = school_id, 'Valid invite failed';
  assert (select role from public.bidayaat_join_institution(invite)) = 'student', 'Repeat join failed';
  begin
    perform public.bidayaat_join_institution(current_setting('bidayaat_test.invite_b'));
    raise exception 'Cross-school enrollment was allowed' using errcode = 'XX000';
  exception when raise_exception then null;
  end;
  assert not exists (select 1 from public.bidayaat_institution_invites), 'Student can read invite codes';
  begin
    perform public.bidayaat_institution_roster(school_id);
    raise exception 'Student can read roster';
  exception when insufficient_privilege then null;
  end;
  update public.bidayaat_learner_state set hook_completed = true, hook_choice = 'a', familiarity = 2, level = 'beginner'
  where user_id = auth.uid();
  assert found, 'Learner state update failed';
  begin
    insert into public.bidayaat_case_progress (user_id, case_id, selected_choice_id)
    values (auth.uid(), practice_case, 'unrecognized');
    raise exception 'Invalid answer was accepted';
  exception when insufficient_privilege then null;
  end;
  insert into public.bidayaat_case_progress (user_id, case_id, selected_choice_id, is_completed, completed_at)
  values (auth.uid(), practice_case, 'one', true, now())
  on conflict (user_id, case_id) do update set is_completed = excluded.is_completed, completed_at = excluded.completed_at;
  assert (select selected_choice_id from public.bidayaat_case_progress where user_id = auth.uid()) = 'one',
    'Saved answer is unavailable to the learner';
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare
  school_id uuid := current_setting('bidayaat_test.school_a')::uuid;
begin
  assert exists (select 1 from public.bidayaat_institution_roster(school_id)
    where display_name = 'Student A' and completed = 1), 'School cannot see its own completion count';
  assert not exists (select 1 from public.bidayaat_case_progress), 'Staff can read individual answers';
  perform public.bidayaat_rotate_invites(school_id);
  assert not exists (select 1 from public.bidayaat_institution_invites where code = current_setting('bidayaat_test.invite_a')),
    'Invite rotation retained the old code';
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
begin
  begin
    perform public.bidayaat_institution_roster(current_setting('bidayaat_test.school_a')::uuid);
    raise exception 'Cross-school roster was exposed';
  exception when insufficient_privilege then null;
  end;
  assert not exists (select 1 from public.bidayaat_profiles where display_name = 'Student A'), 'Cross-school profile was exposed';
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000004","role":"authenticated","app_metadata":{"role":"content_admin"}}';
insert into public.bidayaat_case_studies (slug, title, topic, difficulty, content, created_by)
values ('sql-test-draft', 'Test draft', 'Tests', 'beginner',
  '{"story":"Testing","prompt":"Choose","choices":[{"id":"a"},{"id":"b"}]}', auth.uid());

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
  assert not exists (select 1 from public.bidayaat_case_studies where slug = 'sql-test-draft'), 'Draft was visible to a student';
  update public.bidayaat_case_studies set title = 'Unauthorized edit' where slug = 'diversification-first';
  assert not found, 'Student could edit content';
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000004","role":"authenticated","app_metadata":{"role":"content_admin"}}';
update public.bidayaat_case_studies set is_published = true where slug = 'sql-test-draft';

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
  assert exists (select 1 from public.bidayaat_case_studies where slug = 'sql-test-draft'), 'Published case was unavailable';
end;
$$;

rollback;
