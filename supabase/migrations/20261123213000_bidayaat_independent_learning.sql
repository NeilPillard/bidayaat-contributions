alter table public.bidayaat_learner_state
  add column independent boolean not null default false;

-- Only the enrollment function can grant independent learner access.
revoke insert, update on public.bidayaat_learner_state from authenticated;
grant insert (user_id, hook_completed, hook_choice, familiarity, level, current_case, updated_at),
      update (hook_completed, hook_choice, familiarity, level, current_case, updated_at)
  on public.bidayaat_learner_state to authenticated;

-- PostgREST upserts include user_id in the update clause. RLS keeps it tied to the caller.
grant update (user_id) on public.bidayaat_learner_state to authenticated;

alter function bidayaat_private.has_student_membership() rename to can_use_learning_path;

create or replace function bidayaat_private.can_use_learning_path()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bidayaat_institution_members
    where user_id = (select bidayaat_private.account_id()) and role = 'student'
  ) or (
    not exists (
      select 1 from public.bidayaat_institution_members
      where user_id = (select bidayaat_private.account_id())
    ) and exists (
      select 1 from public.bidayaat_learner_state
      where user_id = (select bidayaat_private.account_id()) and independent
    )
  );
$$;

create function public.bidayaat_start_independent_learning(p_familiarity integer, p_hook_choice text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := bidayaat_private.account_id();
begin
  if v_user_id is null or bidayaat_private.is_content_admin() then
    raise exception 'A registered learner account is required.' using errcode = '42501';
  end if;
  if p_familiarity is null or p_familiarity not between 0 and 10
    or p_hook_choice is null or p_hook_choice not in ('a', 'b') then
    raise exception 'Choose a valid starting point and complete the opening challenge.' using errcode = '22023';
  end if;
  perform 1 from auth.users where id = v_user_id and email_confirmed_at is not null for no key update;
  if not found or exists (select 1 from public.bidayaat_institution_members where user_id = v_user_id) then
    raise exception 'Independent enrollment requires a confirmed email and an account without an institution.' using errcode = '42501';
  end if;
  insert into public.bidayaat_learner_state (user_id, independent, hook_completed, hook_choice, familiarity, level)
  values (v_user_id, true, true, p_hook_choice, p_familiarity,
    case when p_familiarity <= 3 then 'beginner' when p_familiarity <= 6 then 'intermediate' else 'advanced' end)
  on conflict (user_id) do update set independent = true
  where not bidayaat_learner_state.independent;
end;
$$;

revoke all on function public.bidayaat_start_independent_learning(integer, text) from public, anon, authenticated;
grant execute on function public.bidayaat_start_independent_learning(integer, text) to authenticated;
