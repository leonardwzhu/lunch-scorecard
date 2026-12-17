-- Special meals (company dinners, team outings): the owner adds them, everyone rates them.
-- They have their own ratings and never count toward the lunch leaderboard, streaks or recap.
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.
-- Needs 009_question_admin.sql (the owner's secret key).

create table if not exists public.meals (
  id         bigint generated always as identity primary key,
  day        date not null,
  name       text not null check (char_length(btrim(name)) between 2 and 80),
  created_at timestamptz not null default now()
);
create index if not exists meals_day on public.meals (day);
alter table public.meals enable row level security;
revoke all on public.meals from anon, authenticated;
grant select on public.meals to anon, authenticated;
drop policy if exists "read meals" on public.meals;
create policy "read meals" on public.meals for select using (true);

-- Only the owner's key can add or remove a meal.
create or replace function public.add_meal(token text, d date, n text) returns bigint
language plpgsql security definer set search_path = public as $$
declare new_id bigint;
begin
  if not public.is_admin(token) then raise exception 'Not allowed'; end if;
  insert into public.meals (day, name) values (d, btrim(n)) returning id into new_id;
  return new_id;
end $$;

create or replace function public.delete_meal(token text, meal bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(token) then raise exception 'Not allowed'; end if;
  delete from public.meals where id = meal; -- its ratings go with it
end $$;

revoke all on function public.add_meal(text, date, text), public.delete_meal(text, bigint) from public;
grant execute on function public.add_meal(text, date, text), public.delete_meal(text, bigint) to anon, authenticated;

-- Ratings: one per person per meal, from the day of the meal until a week after.
create table if not exists public.meal_votes (
  meal_id    bigint not null references public.meals (id) on delete cascade,
  voter_id   text not null check (char_length(voter_id) between 8 and 64),
  voter_name text not null default '' check (char_length(voter_name) <= 40),
  stars      smallint not null check (stars between 1 and 5),
  comment    text not null default '' check (char_length(comment) <= 200),
  updated_at timestamptz not null default now(),
  primary key (meal_id, voter_id)
);

create or replace function public.meal_votes_check() returns trigger
language plpgsql as $$
declare d date;
begin
  select day into d from public.meals where id = new.meal_id;
  if d is null then raise exception 'No such meal'; end if;
  -- A day of slack on each side for time zones (the server runs on UTC).
  if current_date < d - 1 or current_date > d + 8 then raise exception 'Rating is closed for this meal'; end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists meal_votes_check on public.meal_votes;
create trigger meal_votes_check before insert or update on public.meal_votes
  for each row execute function public.meal_votes_check();

alter table public.meal_votes enable row level security;
grant select, insert, update on public.meal_votes to anon, authenticated;
drop policy if exists "read meal votes"   on public.meal_votes;
drop policy if exists "add meal votes"    on public.meal_votes;
drop policy if exists "change meal votes" on public.meal_votes;
create policy "read meal votes"   on public.meal_votes for select using (true);
create policy "add meal votes"    on public.meal_votes for insert with check (true);
create policy "change meal votes" on public.meal_votes for update using (true) with check (true);

do $$ begin
  alter publication supabase_realtime add table public.meals, public.meal_votes;
exception when duplicate_object then null; end $$;
