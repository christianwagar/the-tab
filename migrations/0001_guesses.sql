-- Anonymous guess-vs-actual numbers, sent only when someone presses "Add my guess anonymously".
-- No user id, IP, user agent or time is stored. Totals arrive rounded to the nearest 10.
CREATE TABLE IF NOT EXISTS guesses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL,
  guess_hours INTEGER,
  actual_hours INTEGER NOT NULL,
  guess_chats INTEGER,
  actual_chats INTEGER NOT NULL,
  tools TEXT NOT NULL
);
