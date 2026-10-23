alter table public.students
  add constraint students_classroom_id_id_unique unique (classroom_id, id);

create table public.classroom_market_quotes (
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  symbol text not null check (symbol = upper(symbol) and length(symbol) between 1 and 12),
  company_name text not null,
  sector text not null default '',
  price numeric(14, 4) not null check (price > 0),
  change_percent numeric(8, 4) not null default 0,
  quote_available boolean not null default false,
  quote_provider text,
  market_date date,
  screening text not null default 'Review needed',
  updated_at timestamptz not null default now(),
  primary key (classroom_id, symbol)
);

create table public.classroom_market_quote_history (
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

create index classroom_market_quote_history_lookup_idx
  on public.classroom_market_quote_history (classroom_id, symbol, fetched_at desc);

create table public.classroom_portfolio_holdings (
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  symbol text not null,
  shares integer not null check (shares > 0),
  average_price numeric(14, 4) not null check (average_price > 0),
  updated_at timestamptz not null default now(),
  primary key (classroom_id, student_id, symbol),
  foreign key (classroom_id, symbol)
    references public.classroom_market_quotes (classroom_id, symbol) on delete restrict
);

create table public.classroom_market_trades (
  id bigint generated always as identity primary key,
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  actor_id uuid not null references auth.users (id) on delete restrict,
  symbol text not null,
  side text not null check (side in ('buy', 'sell')),
  shares integer not null check (shares between 1 and 10000),
  unit_price numeric(14, 4) not null check (unit_price > 0),
  total_value numeric(16, 2) not null check (total_value > 0),
  cash_after numeric(14, 2) not null check (cash_after >= 0),
  created_at timestamptz not null default now(),
  foreign key (classroom_id, student_id)
    references public.students (classroom_id, id) on delete cascade,
  foreign key (classroom_id, symbol)
    references public.classroom_market_quotes (classroom_id, symbol) on delete restrict
);

create index classroom_market_trades_student_idx
  on public.classroom_market_trades (classroom_id, student_id, created_at desc);

alter table public.classroom_market_quotes enable row level security;
alter table public.classroom_market_quote_history enable row level security;
alter table public.classroom_portfolio_holdings enable row level security;
alter table public.classroom_market_trades enable row level security;

revoke all on public.classroom_market_quotes, public.classroom_market_quote_history, public.classroom_portfolio_holdings, public.classroom_market_trades
  from public, anon, authenticated;
grant select on public.classroom_market_quotes, public.classroom_market_quote_history, public.classroom_portfolio_holdings, public.classroom_market_trades
  to authenticated;

create policy "Class members can read practice quotes"
  on public.classroom_market_quotes for select to authenticated
  using (public.is_classroom_member(classroom_id));

create policy "Class members can read practice quote history"
  on public.classroom_market_quote_history for select to authenticated
  using (public.is_classroom_member(classroom_id));

create policy "Teachers and linked students can read holdings"
  on public.classroom_portfolio_holdings for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_portfolio_holdings.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = classroom_portfolio_holdings.student_id
    )
  );

create policy "Teachers and linked students can read their trade history"
  on public.classroom_market_trades for select to authenticated
  using (
    public.is_classroom_teacher(classroom_id)
    or exists (
      select 1 from public.classroom_memberships m
      where m.classroom_id = classroom_market_trades.classroom_id
        and m.user_id = (select auth.uid())
        and m.role = 'student'
        and m.student_id = classroom_market_trades.student_id
    )
  );

create function public.sync_classroom_market_quotes()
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
create trigger classroom_state_market_quotes
  after insert or update of state on public.classroom_state
  for each row execute function public.sync_classroom_market_quotes();

update public.classroom_state set updated_at = now();

create function public.execute_classroom_market_trade(
  p_classroom_id uuid,
  p_student_legacy_id text,
  p_symbol text,
  p_side text,
  p_shares integer default 1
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
  v_quote public.classroom_market_quotes%rowtype;
  v_existing_shares integer;
  v_average_price numeric(14, 4);
  v_trade_shares integer := p_shares;
  v_total numeric(16, 2);
  v_cash_after numeric(14, 2);
  v_assets_after numeric(12, 2);
  v_portfolio jsonb;
  v_students jsonb;
  v_state jsonb;
  v_side text := lower(trim(p_side));
  v_symbol text := upper(trim(p_symbol));
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if v_side not in ('buy', 'sell') then raise exception 'Trade side must be buy or sell'; end if;
  if v_trade_shares is null or v_trade_shares < 1 or v_trade_shares > 10000 then
    raise exception 'Trade quantity must be between 1 and 10000 shares';
  end if;

  select c.owner_id into v_owner_id
  from public.classrooms c
  where c.id = p_classroom_id;
  if v_owner_id is null then raise exception 'Classroom not found'; end if;

  select s.* into v_student
  from public.students s
  where s.classroom_id = p_classroom_id and s.legacy_id = p_student_legacy_id
  for update;
  if not found then raise exception 'Student not found in this classroom'; end if;

  if not public.is_classroom_teacher(p_classroom_id) and not exists (
    select 1 from public.classroom_memberships m
    where m.classroom_id = p_classroom_id
      and m.user_id = v_user_id
      and m.role = 'student'
      and m.student_id = v_student.id
  ) then
    raise exception 'Trade access denied for this student';
  end if;

  select q.* into v_quote
  from public.classroom_market_quotes q
  where q.classroom_id = p_classroom_id and q.symbol = v_symbol
  for share;
  if not found then raise exception 'Practice quote not found'; end if;

  v_total := round(v_quote.price * v_trade_shares, 2);
  if v_side = 'buy' then
    if v_student.balance < v_total then raise exception 'Insufficient virtual cash'; end if;

    insert into public.classroom_portfolio_holdings
      (classroom_id, student_id, symbol, shares, average_price, updated_at)
    values (p_classroom_id, v_student.id, v_symbol, v_trade_shares, v_quote.price, now())
    on conflict (classroom_id, student_id, symbol) do update set
      average_price = round(
        (public.classroom_portfolio_holdings.average_price * public.classroom_portfolio_holdings.shares
          + excluded.average_price * excluded.shares)
        / (public.classroom_portfolio_holdings.shares + excluded.shares), 4
      ),
      shares = public.classroom_portfolio_holdings.shares + excluded.shares,
      updated_at = now();

    update public.students s set
      balance = s.balance - v_total,
      assets = s.assets + v_total,
      updated_at = now()
    where s.id = v_student.id
    returning s.balance, s.assets into v_cash_after, v_assets_after;
  else
    select h.shares, h.average_price into v_existing_shares, v_average_price
    from public.classroom_portfolio_holdings h
    where h.classroom_id = p_classroom_id and h.student_id = v_student.id and h.symbol = v_symbol
    for update;
    if not found or v_existing_shares < v_trade_shares then
      raise exception 'Insufficient shares to complete this sale';
    end if;

    if v_existing_shares = v_trade_shares then
      delete from public.classroom_portfolio_holdings h
      where h.classroom_id = p_classroom_id and h.student_id = v_student.id and h.symbol = v_symbol;
    else
      update public.classroom_portfolio_holdings h set
        shares = h.shares - v_trade_shares,
        updated_at = now()
      where h.classroom_id = p_classroom_id and h.student_id = v_student.id and h.symbol = v_symbol;
    end if;

    update public.students s set
      balance = s.balance + v_total,
      assets = greatest(0, s.assets - round(v_average_price * v_trade_shares, 2)),
      updated_at = now()
    where s.id = v_student.id
    returning s.balance, s.assets into v_cash_after, v_assets_after;
  end if;

  insert into public.classroom_market_trades
    (classroom_id, student_id, actor_id, symbol, side, shares, unit_price, total_value, cash_after)
  values
    (p_classroom_id, v_student.id, v_user_id, v_symbol, v_side, v_trade_shares, v_quote.price, v_total, v_cash_after);

  select coalesce(jsonb_agg(jsonb_build_object(
    'symbol', h.symbol,
    'shares', h.shares,
    'avgPrice', h.average_price,
    'price', q.price
  ) order by h.symbol), '[]'::jsonb)
  into v_portfolio
  from public.classroom_portfolio_holdings h
  join public.classroom_market_quotes q
    on q.classroom_id = h.classroom_id and q.symbol = h.symbol
  where h.classroom_id = p_classroom_id and h.student_id = v_student.id;

  select cs.state into v_state
  from public.classroom_state cs
  where cs.owner_id = v_owner_id
  for update;
  if v_state is null then raise exception 'Classroom snapshot is unavailable'; end if;

  if not exists (
    select 1 from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) x(value)
    where x.value->>'id' = v_student.legacy_id
  ) then raise exception 'Student snapshot record is unavailable'; end if;

  select coalesce(jsonb_agg(
    case when x.value->>'id' = v_student.legacy_id then
      x.value || jsonb_build_object(
        'balance', v_cash_after,
        'assets', v_assets_after,
        'portfolio', v_portfolio
      )
    else x.value end
    order by x.ordinality
  ), '[]'::jsonb)
  into v_students
  from jsonb_array_elements(coalesce(v_state->'students', '[]'::jsonb)) with ordinality as x(value, ordinality);

  update public.classroom_state cs set
    state = jsonb_set(v_state, '{students}', v_students, false),
    updated_at = now()
  where cs.owner_id = v_owner_id;

  return jsonb_build_object(
    'symbol', v_symbol,
    'side', v_side,
    'shares', v_trade_shares,
    'unit_price', v_quote.price,
    'total_value', v_total,
    'cash_after', v_cash_after,
    'assets_after', v_assets_after,
    'portfolio', v_portfolio
  );
end;
$$;

grant execute on function public.execute_classroom_market_trade(uuid, text, text, text, integer) to authenticated;
revoke all on function public.execute_classroom_market_trade(uuid, text, text, text, integer) from public, anon;
-- The game uses separate virtual QAR, not the legacy classroom spending balance.
-- Remove this earlier prototype RPC so it cannot expose a second trading path.
drop function public.execute_classroom_market_trade(uuid, text, text, text, integer);
