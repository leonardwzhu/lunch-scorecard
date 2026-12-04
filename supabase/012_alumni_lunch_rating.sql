-- Alumni rate their own lunch: a 1-5 score for what they had (shown in the Alumni corner, never counted).
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

alter table public.absences add column if not exists ate_stars smallint;
alter table public.absences drop constraint if exists absences_ate_stars_check;
alter table public.absences add constraint absences_ate_stars_check check (ate_stars is null or ate_stars between 1 and 5);

grant update (ate_stars) on public.absences to anon, authenticated;
