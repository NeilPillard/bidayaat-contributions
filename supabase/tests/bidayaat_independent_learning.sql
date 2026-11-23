begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('98b10000-0000-4000-8000-000000000021', 'independent-learner@example.invalid', now()),
  ('98b10000-0000-4000-8000-000000000022', 'independent-staff@example.invalid', now()),
  ('98b10000-0000-4000-8000-000000000023', 'independent-unconfirmed@example.invalid', null);

set local role authenticated;
set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000021","role":"authenticated"}';
do $$
begin
  assert not bidayaat_private.can_use_learning_path(), 'Unenrolled account can save progress';
  assert not has_column_privilege(current_user, 'public.bidayaat_learner_state', 'independent', 'UPDATE'),
    'Clients can modify the independent enrollment flag';
  perform public.bidayaat_start_independent_learning(6, 'b');
  assert bidayaat_private.can_use_learning_path(), 'Independent learner has no path access';
  perform public.bidayaat_start_independent_learning(10, 'a');
  assert exists (select 1 from public.bidayaat_learner_state
    where user_id = auth.uid() and independent and hook_completed and hook_choice = 'b'
      and familiarity = 6 and level = 'intermediate'), 'Selected path was not saved, or changed during retry';
  insert into public.bidayaat_learner_state (user_id, familiarity, level)
    values (auth.uid(), 7, 'advanced')
    on conflict (user_id) do update set user_id = excluded.user_id, familiarity = excluded.familiarity, level = excluded.level;
  insert into public.bidayaat_case_progress (user_id, case_id, selected_choice_id, is_completed, completed_at)
    select auth.uid(), id, 'one', true, now() from public.bidayaat_case_studies where slug = 'diversification-first';
  assert exists (select 1 from public.bidayaat_case_progress where user_id = auth.uid()), 'Independent progress did not save';
  assert not exists (select 1 from public.bidayaat_institutions), 'Independent learner can read an institution';
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000022","role":"authenticated"}';
do $$
begin
  perform public.bidayaat_create_institution('Independent learning test school');
  assert not exists (select 1 from public.bidayaat_case_progress), 'Staff can read independent learner progress';
  begin
    perform public.bidayaat_start_independent_learning(4, 'a');
    raise exception 'Staff enrollment was accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claims = '{"sub":"98b10000-0000-4000-8000-000000000023","role":"authenticated"}';
do $$
begin
  begin
    perform public.bidayaat_start_independent_learning(4, 'a');
    raise exception 'Unconfirmed account was enrolled';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role anon;
do $$
begin
  assert not has_function_privilege(current_user, 'public.bidayaat_start_independent_learning(integer,text)', 'EXECUTE'),
    'Anonymous enrollment is allowed';
end;
$$;

rollback;
