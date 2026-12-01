-- Profile pictures: each person picks a color and an emoji.
-- People are matched by name (the same way the app groups ratings), so it follows them to every device.
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

create table if not exists public.profile_pictures (
  name_key   text primary key check (name_key = lower(trim(name_key)) and char_length(name_key) between 1 and 40),
  voter_id   text not null check (char_length(voter_id) between 8 and 64), -- the browser that last changed it
  color      text not null check (color ~ '^#[0-9a-f]{6}$'),
  emoji      text not null default '',                                         -- '' means show initials
  updated_at timestamptz not null default now()
);

-- Room for any single emoji, including skin tones, flags and family sequences.
alter table public.profile_pictures drop constraint if exists profile_pictures_emoji_check;
alter table public.profile_pictures add constraint profile_pictures_emoji_check check (char_length(emoji) <= 16);

create or replace function public.profile_pictures_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profile_pictures_touch on public.profile_pictures;
create trigger profile_pictures_touch before insert or update on public.profile_pictures
  for each row execute function public.profile_pictures_touch();

alter table public.profile_pictures enable row level security;
grant select, insert, update on public.profile_pictures to anon, authenticated;
drop policy if exists "read pictures"   on public.profile_pictures;
drop policy if exists "add pictures"    on public.profile_pictures;
drop policy if exists "change pictures" on public.profile_pictures;
create policy "read pictures"   on public.profile_pictures for select using (true);
create policy "add pictures"    on public.profile_pictures for insert with check (true);
create policy "change pictures" on public.profile_pictures for update using (true) with check (true);

do $$ begin
  alter publication supabase_realtime add table public.profile_pictures;
exception when duplicate_object then null; end $$;
