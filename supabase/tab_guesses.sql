-- The Tab: anonymous guess-vs-actual numbers in Supabase.
-- Applied to the Supabase project "The Tab". (An earlier copy sits in the Portfolio project, unused.)
-- The public (anon / publishable) key may insert a row and nothing else:
-- no select, update or delete. Read the rows in the Supabase dashboard or SQL editor.
create table public.tab_guesses (
  id bigint generated always as identity primary key,
  year smallint not null check (year between 2023 and 2100),
  guess_hours integer check (guess_hours between 0 and 10000),
  actual_hours integer not null check (actual_hours between 0 and 10000),
  guess_chats integer check (guess_chats between 0 and 200000),
  actual_chats integer not null check (actual_chats between 0 and 200000),
  tools text[] not null default '{}'
    check (cardinality(tools) <= 10 and tools <@ array['chatgpt','claude','claude-code','cursor','gemini']::text[]),
  constraint tab_guesses_has_a_guess check (guess_hours is not null or guess_chats is not null)
);

comment on table public.tab_guesses is
  'The Tab: anonymous guess-vs-actual numbers, added only when someone presses "Add my guess anonymously". Totals arrive rounded to 10. No user id, IP, browser or time is stored.';

alter table public.tab_guesses enable row level security;

revoke all on table public.tab_guesses from anon, authenticated;
grant insert (year, guess_hours, actual_hours, guess_chats, actual_chats, tools)
  on table public.tab_guesses to anon;

create policy "Anyone can add an anonymous guess"
  on public.tab_guesses
  for insert
  to anon
  with check (true);
