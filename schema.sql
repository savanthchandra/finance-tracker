-- Paste this whole file into Supabase > SQL Editor and press Run, once.

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  category text not null check (char_length(category) between 1 and 40),
  mode text not null check (mode in ('UPI', 'Cash', 'Card')),
  note text not null default '' check (char_length(note) <= 200),
  spent_on date not null
);

create table public.budgets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (char_length(category) between 1 and 40),
  monthly_limit numeric(12, 2) not null check (monthly_limit > 0),
  primary key (user_id, category)
);

-- One row per stock or mutual fund
create table public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('stock', 'fund')),
  name text not null check (char_length(name) between 1 and 80),
  current_price numeric(14, 4) not null check (current_price >= 0),
  price_date date not null,
  unique (id, user_id)
);

-- One row per purchase or SIP instalment
create table public.lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  holding_id uuid not null,
  bought_on date not null,
  units numeric(18, 6) not null check (units > 0),
  price numeric(14, 4) not null check (price > 0),
  -- A purchase can only belong to a holding owned by the same person
  foreign key (holding_id, user_id) references public.holdings (id, user_id) on delete cascade
);

create index on public.expenses (user_id, spent_on);
create index on public.lots (holding_id, user_id);

-- Row-level security: each signed-in person can only reach rows with their own user_id
alter table public.expenses enable row level security;
alter table public.budgets enable row level security;
alter table public.holdings enable row level security;
alter table public.lots enable row level security;

create policy "own rows" on public.expenses for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.budgets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.holdings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.lots for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-in people may use the tables (limited by the rules above); visitors may not
revoke all on public.expenses, public.budgets, public.holdings, public.lots from anon;
grant select, insert, update, delete
  on public.expenses, public.budgets, public.holdings, public.lots to authenticated;
