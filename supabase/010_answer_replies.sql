-- Replies to answers on the question of the week.
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

create table if not exists public.answer_replies (
  id              bigint generated always as identity primary key,
  day             date not null,                     -- the question's date (same as answers.day)
  answer_voter_id text not null check (char_length(answer_voter_id) between 8 and 64), -- whose answer this replies to
  voter_id        text not null check (char_length(voter_id) between 8 and 64),
  voter_name      text not null default '' check (char_length(voter_name) <= 40),
  reply           text not null check (char_length(reply) between 1 and 200),
  created_at      timestamptz not null default now()
);
create index if not exists answer_replies_day on public.answer_replies (day);

-- The server sets the time, so nobody can backdate a reply.
create or replace function public.answer_replies_stamp() returns trigger
language plpgsql as $$
begin
  new.created_at := now();
  return new;
end $$;

drop trigger if exists answer_replies_stamp on public.answer_replies;
create trigger answer_replies_stamp before insert on public.answer_replies
  for each row execute function public.answer_replies_stamp();

-- Anyone can read and add replies; nobody can edit or delete them from the page.
alter table public.answer_replies enable row level security;
grant select, insert on public.answer_replies to anon, authenticated;
drop policy if exists "read replies" on public.answer_replies;
drop policy if exists "add replies"  on public.answer_replies;
create policy "read replies" on public.answer_replies for select using (true);
create policy "add replies"  on public.answer_replies for insert with check (true);

do $$ begin
  alter publication supabase_realtime add table public.answer_replies;
exception when duplicate_object then null; end $$;
