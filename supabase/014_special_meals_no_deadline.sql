-- Special meals stay open for rating with no end date: anyone with the link (or the Special meals card)
-- can rate one any time from the day of the meal on. Rating before the meal is still refused.
-- Run once in Supabase after 013: SQL Editor → New query → paste → Run. Safe to run again.

create or replace function public.meal_votes_check() returns trigger
language plpgsql as $$
declare d date;
begin
  select day into d from public.meals where id = new.meal_id;
  if d is null then raise exception 'No such meal'; end if;
  -- A day of slack for time zones (the server runs on UTC); no closing date.
  if current_date < d - 1 then raise exception 'Rating opens on the day of the meal'; end if;
  new.updated_at := now();
  return new;
end $$;
