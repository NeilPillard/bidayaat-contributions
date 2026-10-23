create table if not exists public.student_game_transactions (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('stock_buy', 'stock_sell', 'mission_reward', 'reward_request', 'reward_approval')),
  symbol text,
  quantity integer not null default 0 check (quantity >= 0),
  cash_delta numeric not null default 0,
  coins_delta integer not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.student_game_transactions enable row level security;
revoke all on table public.student_game_transactions from anon, authenticated;

create function public.get_class_leaderboard(p_classroom_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
  v_result jsonb;
begin
  if not public.is_classroom_member(p_classroom_id) then raise exception 'Classroom membership required'; end if;
  select cs.state into v_state
  from public.classrooms c
  join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id;
  if v_state is null then raise exception 'Classroom state is unavailable'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'name', s.value->>'name',
    'xp', coalesce((s.value->>'xp')::integer, 0),
    'coins', coalesce((s.value->>'coins')::integer, 0),
    'portfolioValue', coalesce((
      select sum((h.value->>'shares')::numeric * (q.value->>'price')::numeric)
      from jsonb_array_elements(coalesce(s.value->'portfolio', '[]'::jsonb)) h(value)
      join jsonb_array_elements(coalesce(v_state->'quotes', '[]'::jsonb)) q(value)
        on q.value->>'symbol' = h.value->>'symbol'
    ), 0),
    'achievementCount', jsonb_array_length(coalesce(s.value->'achievements', '[]'::jsonb))
  ) order by coalesce((s.value->>'xp')::integer, 0) desc, s.value->>'name'), '[]'::jsonb)
  into v_result
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value);
  return v_result;
end;
$$;

create function public.apply_student_stock_trade(
  p_classroom_id uuid,
  p_symbol text,
  p_side text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_student_row public.students%rowtype;
  v_state jsonb;
  v_student jsonb;
  v_quote_row public.classroom_market_quotes%rowtype;
  v_existing_shares integer;
  v_average_price numeric(14, 4);
  v_total numeric(16, 2);
  v_cash_after numeric(14, 2);
  v_updated_student jsonb;
  v_portfolio jsonb;
  v_holding jsonb;
  v_quote jsonb;
  v_price numeric;
  v_shares integer;
  v_cash numeric;
  v_cost numeric;
  v_updated_state jsonb;
  v_student_array jsonb;
begin
  if p_side is null or p_side not in ('buy', 'sell') then raise exception 'Trade side must be buy or sell'; end if;
  select * into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;

  select * into v_student_row from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  if not found then raise exception 'Student record not found'; end if;

  select cs.state into v_state
  from public.classrooms c
  join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id
  for update of cs;
  if v_state is null then raise exception 'Classroom state is unavailable'; end if;

  select s.value into v_student
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student_row.legacy_id;
  if v_student is null then raise exception 'Student game account is unavailable'; end if;
  select q.* into v_quote_row
  from public.classroom_market_quotes q
  where q.classroom_id = p_classroom_id and q.symbol = upper(trim(p_symbol))
  for share;
  if not found then raise exception 'Company is not available in this practice market'; end if;
  if not v_quote_row.quote_available then raise exception 'A current Twelve Data quote is not available for this company'; end if;
  v_price := v_quote_row.price;
  if v_price <= 0 then raise exception 'Practice quote must be positive'; end if;

  v_portfolio := coalesce(v_student->'portfolio', '[]'::jsonb);
  select h.value into v_holding from jsonb_array_elements(v_portfolio) h(value)
  where h.value->>'symbol' = upper(trim(p_symbol)) limit 1;
  v_shares := coalesce((v_holding->>'shares')::integer, 0);
  v_cash := coalesce((v_student->>'gameCash')::numeric, 10000);
  v_total := round(v_price, 2);
  select h.shares, h.average_price into v_existing_shares, v_average_price
  from public.classroom_portfolio_holdings h
  where h.classroom_id = p_classroom_id and h.student_id = v_student_row.id and h.symbol = upper(trim(p_symbol))
  for update;

  if p_side = 'buy' then
    if v_cash < v_total then raise exception 'Not enough virtual QAR'; end if;
    insert into public.classroom_portfolio_holdings(classroom_id, student_id, symbol, shares, average_price, updated_at)
    values (p_classroom_id, v_student_row.id, upper(trim(p_symbol)), 1, v_price, now())
    on conflict (classroom_id, student_id, symbol) do update set
      shares = public.classroom_portfolio_holdings.shares + 1,
      average_price = round((public.classroom_portfolio_holdings.average_price * public.classroom_portfolio_holdings.shares + excluded.average_price) / (public.classroom_portfolio_holdings.shares + 1), 4),
      updated_at = now();
    if v_holding is null then
      v_portfolio := v_portfolio || jsonb_build_array(jsonb_build_object(
        'symbol', upper(trim(p_symbol)), 'shares', 1, 'avgPrice', v_price, 'price', v_price
      ));
    else
      v_cost := coalesce((v_holding->>'avgPrice')::numeric, (v_holding->>'price')::numeric, v_price);
      select coalesce(jsonb_agg(case when h.value->>'symbol' = upper(trim(p_symbol)) then
        jsonb_set(jsonb_set(h.value, '{shares}', to_jsonb(v_shares + 1)), '{avgPrice}', to_jsonb((v_cost * v_shares + v_price) / (v_shares + 1)))
        else h.value end order by h.ordinality), '[]'::jsonb)
      into v_portfolio from jsonb_array_elements(v_portfolio) with ordinality h(value, ordinality);
    end if;
    v_cash := v_cash - v_total;
  else
    if v_shares < 1 or coalesce(v_existing_shares, 0) < 1 then raise exception 'You do not hold this company'; end if;
    v_cost := coalesce((v_holding->>'avgPrice')::numeric, (v_holding->>'price')::numeric, v_price);
    if v_existing_shares = 1 then
      delete from public.classroom_portfolio_holdings h where h.classroom_id = p_classroom_id and h.student_id = v_student_row.id and h.symbol = upper(trim(p_symbol));
    else
      update public.classroom_portfolio_holdings h set shares = h.shares - 1, updated_at = now()
      where h.classroom_id = p_classroom_id and h.student_id = v_student_row.id and h.symbol = upper(trim(p_symbol));
    end if;
    if v_shares = 1 then
      select coalesce(jsonb_agg(h.value order by h.ordinality), '[]'::jsonb)
      into v_portfolio from jsonb_array_elements(v_portfolio) with ordinality h(value, ordinality)
      where h.value->>'symbol' <> upper(trim(p_symbol));
    else
      select coalesce(jsonb_agg(case when h.value->>'symbol' = upper(trim(p_symbol)) then
        jsonb_set(h.value, '{shares}', to_jsonb(v_shares - 1)) else h.value end order by h.ordinality), '[]'::jsonb)
      into v_portfolio from jsonb_array_elements(v_portfolio) with ordinality h(value, ordinality);
    end if;
    v_cash := v_cash + v_total;
  end if;

  v_updated_student := jsonb_set(jsonb_set(v_student, '{portfolio}', v_portfolio), '{gameCash}', to_jsonb(v_cash));
  select coalesce(jsonb_agg(case when s.value->>'id' = v_student_row.legacy_id then v_updated_student else s.value end order by s.ordinality), '[]'::jsonb)
  into v_student_array from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);
  v_updated_state := jsonb_set(v_state, '{students}', v_student_array);
  update public.classroom_state cs set state = v_updated_state, updated_at = now()
  from public.classrooms c where c.id = p_classroom_id and cs.owner_id = c.owner_id;
  insert into public.classroom_market_trades(classroom_id, student_id, actor_id, symbol, side, shares, unit_price, total_value, cash_after)
  values (p_classroom_id, v_student_row.id, auth.uid(), upper(trim(p_symbol)), p_side, 1, v_price, v_total, v_cash);
  return jsonb_build_object('gameCash', v_cash, 'portfolio', v_portfolio);
end;
$$;

create function public.complete_student_mission(p_classroom_id uuid, p_mission_index integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_student_row public.students%rowtype;
  v_state jsonb;
  v_student jsonb;
  v_mission jsonb;
  v_updated_student jsonb;
  v_updated_mission jsonb;
  v_students jsonb;
  v_missions jsonb;
  v_name text;
  v_progress integer;
  v_checks integer;
  v_reward integer;
  v_coins integer;
  v_xp integer;
begin
  select * into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;
  select * into v_student_row from public.students s where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  if not found then raise exception 'Student record not found'; end if;
  select cs.state into v_state from public.classrooms c join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id for update of cs;
  if v_state is null then raise exception 'Classroom state is unavailable'; end if;
  select s.value into v_student from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student_row.legacy_id;
  v_name := v_student->>'name';
  if p_mission_index < 0 or p_mission_index >= jsonb_array_length(coalesce(v_state->'missions', '[]'::jsonb)) then raise exception 'Mission not found'; end if;
  v_mission := v_state->'missions'->p_mission_index;
  if not coalesce(v_mission->'assigned', '[]'::jsonb) @> jsonb_build_array(v_name) then raise exception 'Mission is not assigned to this student'; end if;
  if coalesce((v_mission->'claimed'->>v_name)::boolean, false) then raise exception 'Mission reward already claimed'; end if;
  v_progress := coalesce((v_mission->'progress'->>v_name)::integer, 0) + 1;
  v_checks := greatest(1, coalesce((v_mission->>'checks')::integer, 1));
  v_reward := greatest(0, coalesce((v_mission->>'reward')::integer, 0));
  v_coins := coalesce((v_student->>'coins')::integer, 0);
  v_xp := coalesce((v_student->>'xp')::integer, 0);
  if v_progress >= v_checks then
    v_progress := v_checks;
    v_mission := jsonb_set(v_mission, '{claimed}', jsonb_set(coalesce(v_mission->'claimed', '{}'::jsonb), array[v_name], 'true'::jsonb, true), true);
    v_mission := jsonb_set(v_mission, '{progress}', jsonb_set(coalesce(v_mission->'progress', '{}'::jsonb), array[v_name], to_jsonb(v_progress), true), true);
    v_coins := v_coins + v_reward;
    v_xp := v_xp + 50;
  else
    v_mission := jsonb_set(v_mission, '{progress}', jsonb_set(coalesce(v_mission->'progress', '{}'::jsonb), array[v_name], to_jsonb(v_progress), true), true);
  end if;
  select coalesce(jsonb_agg(case when m.ordinality = p_mission_index + 1 then v_mission else m.value end order by m.ordinality), '[]'::jsonb)
  into v_missions from jsonb_array_elements(coalesce(v_state->'missions', '[]'::jsonb)) with ordinality m(value, ordinality);
  v_updated_student := jsonb_set(jsonb_set(v_student, '{coins}', to_jsonb(v_coins)), '{xp}', to_jsonb(v_xp));
  select coalesce(jsonb_agg(case when s.value->>'id' = v_student_row.legacy_id then v_updated_student else s.value end order by s.ordinality), '[]'::jsonb)
  into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);
  v_state := jsonb_set(jsonb_set(v_state, '{students}', v_students), '{missions}', v_missions);
  update public.classroom_state cs set state = v_state, updated_at = now()
  from public.classrooms c where c.id = p_classroom_id and cs.owner_id = c.owner_id;
  if v_progress >= v_checks then
    insert into public.student_game_transactions(classroom_id, student_id, kind, coins_delta, details)
    values (p_classroom_id, v_student_row.id, 'mission_reward', v_reward, jsonb_build_object('mission', v_mission->>'title', 'xp_delta', 50));
  end if;
  return jsonb_build_object('progress', v_progress, 'checks', v_checks, 'claimed', v_progress >= v_checks, 'coins', v_coins, 'xp', v_xp);
end;
$$;

create function public.record_student_arena_choice(p_classroom_id uuid, p_choice text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_student_row public.students%rowtype;
  v_state jsonb;
  v_participants jsonb;
begin
  if p_choice is null or p_choice not in ('hold', 'buy', 'cash') then raise exception 'Invalid arena choice'; end if;
  select * into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;
  select * into v_student_row from public.students s where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  select cs.state into v_state from public.classrooms c join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id for update of cs;
  if coalesce((v_state->'arena'->>'active')::boolean, false) is not true then raise exception 'The arena is not open'; end if;
  v_participants := jsonb_set(coalesce(v_state->'arena'->'participants', '{}'::jsonb), array[v_student_row.legacy_id], to_jsonb(p_choice), true);
  v_state := jsonb_set(v_state, '{arena,participants}', v_participants, true);
  update public.classroom_state cs set state = v_state, updated_at = now()
  from public.classrooms c where c.id = p_classroom_id and cs.owner_id = c.owner_id;
end;
$$;

create function public.request_student_game_reward(p_classroom_id uuid, p_item_index integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_student_row public.students%rowtype;
  v_state jsonb;
  v_item jsonb;
  v_requests jsonb;
  v_name text;
  v_result jsonb;
begin
  select * into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;
  select * into v_student_row from public.students s where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  select cs.state into v_state from public.classrooms c join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id for update of cs;
  if p_item_index < 0 or p_item_index >= jsonb_array_length(coalesce(v_state->'rewardItems', '[]'::jsonb)) then raise exception 'Reward not found'; end if;
  v_item := v_state->'rewardItems'->p_item_index;
  v_name := v_student_row.name;
  v_requests := coalesce(v_state->'rewardRequests', '[]'::jsonb);
  if coalesce((v_item->>'stock')::integer, 0) < 1 then raise exception 'This reward is out of stock'; end if;
  if exists(select 1 from jsonb_array_elements(v_requests) r(value) where r.value->>'legacy_student_id' = v_student_row.legacy_id and r.value->>'item' = v_item->>'name' and r.value->>'status' = 'Pending') then raise exception 'A request for this reward is already pending'; end if;
  v_result := jsonb_build_object('student', v_name, 'legacy_student_id', v_student_row.legacy_id, 'item', v_item->>'name', 'cost', coalesce((v_item->>'price')::integer, 0), 'status', 'Pending');
  v_requests := v_requests || jsonb_build_array(v_result);
  v_state := jsonb_set(v_state, '{rewardRequests}', v_requests, true);
  update public.classroom_state cs set state = v_state, updated_at = now()
  from public.classrooms c where c.id = p_classroom_id and cs.owner_id = c.owner_id;
  insert into public.student_game_transactions(classroom_id, student_id, kind, coins_delta, details)
  values (p_classroom_id, v_student_row.id, 'reward_request', 0, v_result);
  return v_result;
end;
$$;

create function public.review_student_game_reward(p_classroom_id uuid, p_request_index integer, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
  v_requests jsonb;
  v_request jsonb;
  v_student jsonb;
  v_students jsonb;
  v_student_row public.students%rowtype;
  v_status text;
  v_coins integer;
  v_item_index integer;
  v_item jsonb;
  v_items jsonb;
begin
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  select cs.state into v_state from public.classrooms c join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id for update of cs;
  v_requests := coalesce(v_state->'rewardRequests', '[]'::jsonb);
  if p_request_index < 0 or p_request_index >= jsonb_array_length(v_requests) then raise exception 'Reward request not found'; end if;
  v_request := v_requests->p_request_index;
  if v_request->>'status' <> 'Pending' then raise exception 'Reward request is no longer pending'; end if;
  select s.value into v_student from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_request->>'legacy_student_id';
  if v_student is null then raise exception 'Student game account is unavailable'; end if;
  v_coins := coalesce((v_student->>'coins')::integer, 0);
  if p_approve and v_coins < coalesce((v_request->>'cost')::integer, 0) then raise exception 'Student does not have enough game coins'; end if;
  if p_approve then
    select (i.ordinality - 1)::integer, i.value into v_item_index, v_item
    from jsonb_array_elements(coalesce(v_state->'rewardItems', '[]'::jsonb)) with ordinality i(value, ordinality)
    where i.value->>'name' = v_request->>'item' limit 1;
    if v_item is null or coalesce((v_item->>'stock')::integer, 0) < 1 then raise exception 'This reward is no longer available'; end if;
    select coalesce(jsonb_agg(case when i.ordinality = v_item_index + 1 then
      jsonb_set(i.value, '{stock}', to_jsonb(greatest(0, coalesce((i.value->>'stock')::integer, 0) - 1))) else i.value end order by i.ordinality), '[]'::jsonb)
    into v_items from jsonb_array_elements(coalesce(v_state->'rewardItems', '[]'::jsonb)) with ordinality i(value, ordinality);
    v_state := jsonb_set(v_state, '{rewardItems}', v_items, true);
  end if;
  v_status := case when p_approve then 'Approved' else 'Declined' end;
  v_request := jsonb_set(v_request, '{status}', to_jsonb(v_status));
  if p_approve then
    v_request := jsonb_set(v_request, '{approved_at}', to_jsonb(now()));
    select s.* into v_student_row from public.students s
    where s.classroom_id = p_classroom_id and s.legacy_id = v_request->>'legacy_student_id' limit 1;
    v_student := jsonb_set(v_student, '{coins}', to_jsonb(v_coins - coalesce((v_request->>'cost')::integer, 0)));
    select coalesce(jsonb_agg(case when s.value->>'id' = v_request->>'legacy_student_id' then v_student else s.value end order by s.ordinality), '[]'::jsonb)
    into v_students from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality s(value, ordinality);
    v_state := jsonb_set(v_state, '{students}', v_students);
    update public.students set updated_at = now() where id = v_student_row.id;
  end if;
  select coalesce(jsonb_agg(case when r.ordinality = p_request_index + 1 then v_request else r.value end order by r.ordinality), '[]'::jsonb)
  into v_requests from jsonb_array_elements(v_requests) with ordinality r(value, ordinality);
  v_state := jsonb_set(v_state, '{rewardRequests}', v_requests, true);
  update public.classroom_state cs set state = v_state, updated_at = now()
  from public.classrooms c where c.id = p_classroom_id and cs.owner_id = c.owner_id;
  if p_approve then
    insert into public.student_game_transactions(classroom_id, student_id, kind, coins_delta, details)
    values (p_classroom_id, v_student_row.id, 'reward_approval', -coalesce((v_request->>'cost')::integer, 0), v_request);
  end if;
  return v_request;
end;
$$;

grant execute on function public.get_class_leaderboard(uuid) to authenticated;
grant execute on function public.apply_student_stock_trade(uuid, text, text) to authenticated;
grant execute on function public.complete_student_mission(uuid, integer) to authenticated;
grant execute on function public.record_student_arena_choice(uuid, text) to authenticated;
grant execute on function public.request_student_game_reward(uuid, integer) to authenticated;
grant execute on function public.review_student_game_reward(uuid, integer, boolean) to authenticated;
revoke all on function public.get_class_leaderboard(uuid) from public, anon;
revoke all on function public.apply_student_stock_trade(uuid, text, text) from public, anon;
revoke all on function public.complete_student_mission(uuid, integer) from public, anon;
revoke all on function public.record_student_arena_choice(uuid, text) from public, anon;
revoke all on function public.request_student_game_reward(uuid, integer) from public, anon;
revoke all on function public.review_student_game_reward(uuid, integer, boolean) from public, anon;

create or replace function public.get_student_classroom_state(p_classroom_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership public.classroom_memberships%rowtype;
  v_legacy_id text;
  v_student_name text;
  v_state jsonb;
begin
  select * into v_membership from public.classroom_memberships m
  where m.classroom_id = p_classroom_id and m.user_id = auth.uid() and m.role = 'student';
  if not found then raise exception 'Student membership required'; end if;
  select s.legacy_id, s.name into v_legacy_id, v_student_name from public.students s
  where s.id = v_membership.student_id and s.classroom_id = p_classroom_id;
  if not found then raise exception 'Student record not found'; end if;
  select cs.state into v_state from public.classrooms c join public.classroom_state cs on cs.owner_id = c.owner_id
  where c.id = p_classroom_id;
  if v_state is null then raise exception 'Classroom state is unavailable'; end if;

  v_state := jsonb_set(v_state, '{students}', (select coalesce(jsonb_agg(s.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value) where s.value->>'id' = v_legacy_id));
  v_state := jsonb_set(v_state, '{earnings}', (select coalesce(jsonb_agg(e.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'earnings', '[]'::jsonb)) e(value) where e.value->>'student' = v_student_name));
  v_state := jsonb_set(v_state, '{transfers}', (select coalesce(jsonb_agg(t.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'transfers', '[]'::jsonb)) t(value) where t.value->>'from' = v_student_name or t.value->>'to' = v_student_name));
  v_state := jsonb_set(v_state, '{requests}', (select coalesce(jsonb_agg(r.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'requests', '[]'::jsonb)) r(value) where r.value->>'student' = v_student_name));
  v_state := jsonb_set(v_state, '{rewardRequests}', (select coalesce(jsonb_agg(r.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'rewardRequests', '[]'::jsonb)) r(value) where r.value->>'legacy_student_id' = v_legacy_id or (not (r.value ? 'legacy_student_id') and r.value->>'student' = v_student_name)));
  v_state := jsonb_set(v_state, '{tickets}', (select coalesce(jsonb_agg(t.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'tickets', '[]'::jsonb)) t(value) where t.value->>'student' = v_student_name));
  v_state := jsonb_set(v_state, '{jobs}', (select coalesce(jsonb_agg(j.value), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_state->'jobs', '[]'::jsonb)) j(value) where j.value->>'employee' = v_student_name));
  v_state := jsonb_set(v_state, '{missions}', (select coalesce(jsonb_agg(
    jsonb_set(jsonb_set(jsonb_set(m.value, '{assigned}', jsonb_build_array(v_student_name)),
      '{progress}', jsonb_build_object(v_student_name, coalesce(m.value->'progress'->v_student_name, '0'::jsonb))),
      '{claimed}', jsonb_build_object(v_student_name, coalesce(m.value->'claimed'->v_student_name, 'false'::jsonb)))
    ), '[]'::jsonb) from jsonb_array_elements(coalesce(v_state->'missions', '[]'::jsonb)) m(value)
    where coalesce(m.value->'assigned', '[]'::jsonb) @> jsonb_build_array(v_student_name)));
  return v_state;
end;
$$;

grant execute on function public.get_student_classroom_state(uuid) to authenticated;
revoke all on function public.get_student_classroom_state(uuid) from public, anon;

create or replace function public.save_classroom_snapshot(p_classroom_id uuid, p_state jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
  v_current_state jsonb;
  v_students jsonb;
  v_missions jsonb;
  v_reward_items jsonb;
begin
  if not public.is_classroom_teacher(p_classroom_id) then raise exception 'Teacher access required'; end if;
  if jsonb_typeof(p_state) <> 'object' then raise exception 'Classroom state must be an object'; end if;
  select owner_id into v_owner_id from public.classrooms where id = p_classroom_id;
  if v_owner_id is null or v_owner_id <> auth.uid() then raise exception 'Only the class owner can save this classroom'; end if;

  -- Serialize teacher snapshots with student game actions, then preserve the
  -- student-owned fields that may have changed since the teacher loaded the page.
  select state into v_current_state from public.classroom_state where owner_id = v_owner_id for update;
  if v_current_state is not null then
    select coalesce(jsonb_agg(case when old.value is null then incoming.value else incoming.value ||
      jsonb_strip_nulls(jsonb_build_object(
        'gameCash', old.value->'gameCash', 'portfolio', old.value->'portfolio',
        'coins', old.value->'coins', 'xp', old.value->'xp', 'achievements', old.value->'achievements'
      )) end order by incoming.ordinality), '[]'::jsonb)
    into v_students
    from jsonb_array_elements(coalesce(p_state->'students', '[]'::jsonb)) with ordinality incoming(value, ordinality)
    left join lateral (select old_student.value from jsonb_array_elements(coalesce(v_current_state->'students', '[]'::jsonb)) old_student(value)
      where old_student.value->>'id' = incoming.value->>'id' limit 1) old on true;
    p_state := jsonb_set(p_state, '{students}', v_students);

    select coalesce(jsonb_agg(case when old.value is null then incoming.value else incoming.value || jsonb_build_object(
      'progress', coalesce(incoming.value->'progress', '{}'::jsonb) || coalesce(old.value->'progress', '{}'::jsonb),
      'claimed', coalesce(incoming.value->'claimed', '{}'::jsonb) || coalesce(old.value->'claimed', '{}'::jsonb)
    ) end order by incoming.ordinality), '[]'::jsonb)
    into v_missions
    from jsonb_array_elements(coalesce(p_state->'missions', '[]'::jsonb)) with ordinality incoming(value, ordinality)
    left join lateral (select old_mission.value from jsonb_array_elements(coalesce(v_current_state->'missions', '[]'::jsonb)) old_mission(value)
      where old_mission.value->>'title' = incoming.value->>'title' limit 1) old on true;
    p_state := jsonb_set(p_state, '{missions}', v_missions);
    p_state := jsonb_set(p_state, '{rewardRequests}', coalesce(v_current_state->'rewardRequests', '[]'::jsonb), true);
    select coalesce(jsonb_agg(case when old.value is null then incoming.value else jsonb_set(incoming.value, '{stock}', old.value->'stock') end order by incoming.ordinality), '[]'::jsonb)
    into v_reward_items
    from jsonb_array_elements(coalesce(p_state->'rewardItems', '[]'::jsonb)) with ordinality incoming(value, ordinality)
    left join lateral (select old_item.value from jsonb_array_elements(coalesce(v_current_state->'rewardItems', '[]'::jsonb)) old_item(value)
      where old_item.value->>'name' = incoming.value->>'name' limit 1) old on true;
    p_state := jsonb_set(p_state, '{rewardItems}', v_reward_items);
    if p_state->'arena'->>'stage' = v_current_state->'arena'->>'stage' then
      p_state := jsonb_set(p_state, '{arena,participants}',
        coalesce(p_state->'arena'->'participants', '{}'::jsonb) || coalesce(v_current_state->'arena'->'participants', '{}'::jsonb), true);
    end if;
  end if;

  update public.classrooms set
    name = coalesce(nullif(trim(p_state->>'className'), ''), name),
    teacher_name = coalesce(nullif(trim(p_state->>'teacher'), ''), teacher_name),
    currency = coalesce(nullif(trim(p_state->>'currency'), ''), currency),
    week = greatest(1, coalesce((p_state->>'week')::integer, week)),
    settings = coalesce(p_state->'settings', settings),
    updated_at = now()
  where id = p_classroom_id;

  insert into public.students (classroom_id, legacy_id, name, balance, savings, assets, earned, level, job)
  select p_classroom_id,
         coalesce(nullif(s.value->>'id', ''), 'student-' || replace(gen_random_uuid()::text, '-', '')),
         trim(s.value->>'name'),
         coalesce((s.value->>'balance')::numeric, 0),
         coalesce((s.value->>'savings')::numeric, 0),
         coalesce((s.value->>'assets')::numeric, 0),
         coalesce((s.value->>'earned')::numeric, 0),
         greatest(1, coalesce((s.value->>'level')::integer, 1)),
         coalesce(s.value->>'job', '')
  from jsonb_array_elements(coalesce(p_state->'students', '[]'::jsonb)) as s(value)
  where nullif(trim(s.value->>'name'), '') is not null
  on conflict (classroom_id, legacy_id) do update set
    name = excluded.name,
    balance = excluded.balance,
    savings = excluded.savings,
    assets = excluded.assets,
    earned = excluded.earned,
    level = excluded.level,
    job = excluded.job,
    updated_at = now();

  delete from public.students st
  where st.classroom_id = p_classroom_id
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_state->'students', '[]'::jsonb)) as s(value)
      where s.value->>'id' = st.legacy_id
    );

  insert into public.classroom_state (owner_id, state, updated_at)
  values (v_owner_id, p_state, now())
  on conflict (owner_id) do update set state = excluded.state, updated_at = excluded.updated_at;
end;
$$;

grant execute on function public.save_classroom_snapshot(uuid, jsonb) to authenticated;
revoke all on function public.save_classroom_snapshot(uuid, jsonb) from public, anon;
