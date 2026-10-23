-- Upgrade the live QSE practice market to store and trade only provider-backed quotes.
alter table public.classroom_market_quotes
  add column if not exists quote_available boolean not null default false,
  add column if not exists quote_provider text,
  add column if not exists market_date date;

create table if not exists public.classroom_market_quote_history (
  id bigint generated always as identity primary key,
  classroom_id uuid not null,
  symbol text not null,
  price numeric(14, 4) not null check (price > 0),
  change_percent numeric(8, 4) not null default 0,
  quote_provider text not null,
  currency text not null check (currency = 'QAR'),
  market_date date,
  fetched_at timestamptz not null,
  unique (classroom_id, symbol, fetched_at),
  foreign key (classroom_id, symbol)
    references public.classroom_market_quotes (classroom_id, symbol) on delete cascade
);

create index if not exists classroom_market_quote_history_lookup_idx
  on public.classroom_market_quote_history (classroom_id, symbol, fetched_at desc);

alter table public.classroom_market_quote_history enable row level security;
revoke all on public.classroom_market_quote_history from public, anon, authenticated;
grant select on public.classroom_market_quote_history to authenticated;

create policy "Class members can read practice quote history"
  on public.classroom_market_quote_history for select to authenticated
  using (public.is_classroom_member(classroom_id));

create or replace function public.sync_classroom_market_quotes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_classroom_id uuid;
begin
  select c.id into v_classroom_id
  from public.classrooms c
  where c.owner_id = new.owner_id;

  if v_classroom_id is null then return new; end if;

  insert into public.classroom_market_quotes
    (classroom_id, symbol, company_name, sector, price, change_percent, screening, quote_available, quote_provider, market_date, updated_at)
  select v_classroom_id,
         upper(trim(q.value->>'symbol')),
         trim(q.value->>'name'),
         coalesce(q.value->>'sector', ''),
         (q.value->>'price')::numeric,
         coalesce((q.value->>'change')::numeric, 0),
         coalesce(q.value->>'screen', 'Review needed'),
         coalesce((q.value->>'quoteAvailable')::boolean, false),
         nullif(trim(q.value->>'quoteProvider'), ''),
         nullif(q.value->>'marketDate', '')::date,
         now()
  from jsonb_array_elements(coalesce(new.state->'quotes', '[]'::jsonb)) as q(value)
  where nullif(trim(q.value->>'symbol'), '') is not null
    and nullif(trim(q.value->>'name'), '') is not null
    and coalesce((q.value->>'price')::numeric, 0) > 0
  on conflict (classroom_id, symbol) do update set
    company_name = excluded.company_name,
    sector = excluded.sector,
    price = excluded.price,
    change_percent = excluded.change_percent,
    quote_available = excluded.quote_available,
    quote_provider = excluded.quote_provider,
    market_date = excluded.market_date,
    screening = excluded.screening,
    updated_at = now();

  insert into public.classroom_market_quote_history
    (classroom_id, symbol, price, change_percent, quote_provider, currency, market_date, fetched_at)
  select v_classroom_id,
         upper(trim(q.value->>'symbol')),
         (q.value->>'price')::numeric,
         coalesce((q.value->>'change')::numeric, 0),
         trim(q.value->>'quoteProvider'),
         coalesce(q.value->>'currency', 'QAR'),
         nullif(q.value->>'marketDate', '')::date,
         coalesce(nullif(new.state->>'quoteFetchedAt', '')::timestamptz, now())
  from jsonb_array_elements(coalesce(new.state->'quotes', '[]'::jsonb)) as q(value)
  where coalesce((q.value->>'quoteAvailable')::boolean, false)
    and q.value->>'quoteProvider' = 'Twelve Data'
    and coalesce(q.value->>'currency', 'QAR') = 'QAR'
    and coalesce((q.value->>'price')::numeric, 0) > 0
  on conflict (classroom_id, symbol, fetched_at) do nothing;

  return new;
end;
$$;
revoke all on function public.sync_classroom_market_quotes() from public, anon, authenticated;

-- Existing rows are deliberately marked unavailable until refreshed from Twelve Data.
create or replace function public.require_available_market_quote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.classroom_market_quotes q
    where q.classroom_id = new.classroom_id
      and q.symbol = new.symbol
      and q.quote_available
      and q.quote_provider = 'Twelve Data'
  ) then
    raise exception 'A current Twelve Data quote is not available for this company';
  end if;
  return new;
end;
$$;

revoke all on function public.require_available_market_quote() from public, anon, authenticated;
drop trigger if exists classroom_market_trade_requires_quote on public.classroom_market_trades;
create trigger classroom_market_trade_requires_quote
  before insert on public.classroom_market_trades
  for each row execute function public.require_available_market_quote();

create or replace function public.get_class_leaderboard(p_classroom_id uuid)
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
        and coalesce((q.value->>'quoteAvailable')::boolean, false)
    ), 0),
    'achievementCount', jsonb_array_length(coalesce(s.value->'achievements', '[]'::jsonb))
  ) order by coalesce((s.value->>'xp')::integer, 0) desc, s.value->>'name'), '[]'::jsonb)
  into v_result
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value);
  return v_result;
end;
$$;
grant execute on function public.get_class_leaderboard(uuid) to authenticated;
revoke all on function public.get_class_leaderboard(uuid) from public, anon;

create or replace function public.record_student_stress_replay(
  p_classroom_id uuid,
  p_student_legacy_id text,
  p_scenario_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_student public.students%rowtype;
  v_state jsonb;
  v_student_state jsonb;
  v_scenario jsonb;
  v_portfolio jsonb;
  v_holdings jsonb;
  v_before numeric(16, 2);
  v_after numeric(16, 2);
  v_replay_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select c.owner_id into v_owner_id
  from public.classrooms c
  where c.id = p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;

  select s.* into v_student
  from public.students s
  where s.classroom_id = p_classroom_id and s.legacy_id = p_student_legacy_id;
  if not found then raise exception 'Student not found in this classroom'; end if;

  if not public.is_classroom_teacher(p_classroom_id) and not exists (
    select 1 from public.classroom_memberships m
    where m.classroom_id = p_classroom_id
      and m.user_id = v_user_id
      and m.role = 'student'
      and m.student_id = v_student.id
  ) then
    raise exception 'Replay access denied for this student';
  end if;

  select cs.state into v_state
  from public.classroom_state cs
  where cs.owner_id = v_owner_id
  for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

  select s.value into v_student_state
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) s(value)
  where s.value->>'id' = v_student.legacy_id;
  if v_student_state is null then raise exception 'Student game account is unavailable'; end if;

  select x.value into v_scenario
  from jsonb_array_elements(coalesce(v_state->'scenarios', '[]'::jsonb)) x(value)
  where x.value->>'id' = p_scenario_id;
  if v_scenario is null then raise exception 'Scenario is not available'; end if;

  v_portfolio := coalesce(v_student_state->'portfolio', '[]'::jsonb);
  select
    coalesce(sum((h.value->>'shares')::numeric * (q.value->>'price')::numeric), 0),
    coalesce(sum((h.value->>'shares')::numeric * (q.value->>'price')::numeric
      * (1 + coalesce((v_scenario->'impacts'->>(h.value->>'symbol'))::numeric, 0) / 100)), 0),
    coalesce(jsonb_agg(jsonb_build_object(
      'symbol', h.value->>'symbol',
      'shares', (h.value->>'shares')::integer,
      'price', (q.value->>'price')::numeric,
      'impact_percent', coalesce((v_scenario->'impacts'->>(h.value->>'symbol'))::numeric, 0),
      'value_before', round((h.value->>'shares')::numeric * (q.value->>'price')::numeric, 2),
      'value_after', round((h.value->>'shares')::numeric * (q.value->>'price')::numeric
        * (1 + coalesce((v_scenario->'impacts'->>(h.value->>'symbol'))::numeric, 0) / 100), 2)
    ) order by h.value->>'symbol'), '[]'::jsonb)
  into v_before, v_after, v_holdings
  from jsonb_array_elements(v_portfolio) h(value)
  join jsonb_array_elements(coalesce(v_state->'quotes', '[]'::jsonb)) q(value)
    on q.value->>'symbol' = h.value->>'symbol'
   and coalesce((q.value->>'quoteAvailable')::boolean, false);

  insert into public.student_stress_replays (
    classroom_id, student_id, actor_id, scenario_id, scenario_title,
    portfolio_value_before, portfolio_value_after, holdings_snapshot
  ) values (
    p_classroom_id, v_student.id, v_user_id, p_scenario_id, v_scenario->>'title',
    round(v_before, 2), round(v_after, 2), v_holdings
  ) returning id into v_replay_id;

  return jsonb_build_object(
    'id', v_replay_id,
    'scenario_id', p_scenario_id,
    'scenario_title', v_scenario->>'title',
    'portfolio_value_before', round(v_before, 2),
    'portfolio_value_after', round(v_after, 2),
    'change', round(v_after - v_before, 2),
    'holdings', v_holdings
  );
end;
$$;
grant execute on function public.record_student_stress_replay(uuid, text, text) to authenticated;
revoke all on function public.record_student_stress_replay(uuid, text, text) from public, anon;
