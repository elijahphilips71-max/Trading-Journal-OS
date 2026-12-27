/** Same text as supabase/migrations/0003_backtests.sql (a test keeps them in step), so the app can offer it to copy. */
export const BACKTESTS_SQL = `-- Backtests: practice reps on old charts (TradingView Bar Replay).
-- Kept in their own table so they never touch real stats, targets or Dad's view.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run more than once.
create table if not exists public.backtests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  market text not null,
  chart_date date,
  bias text check (bias in ('bullish', 'bearish', 'unclear')),
  r_multiple numeric(6, 2),
  rules_followed boolean,
  lesson text,
  screenshot_path text,
  created_at timestamptz not null default now()
);
comment on column public.backtests.r_multiple is 'Result in R. Null means no trade: the setup was not there.';
create index if not exists backtests_user_idx on public.backtests (user_id, created_at desc);

alter table public.backtests enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'backtests' and policyname = 'own rows') then
    create policy "own rows" on public.backtests
      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;

grant select, insert, update, delete on public.backtests to authenticated, service_role;
notify pgrst, 'reload schema';
`;
