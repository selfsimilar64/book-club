-- Book Club database (Cloudflare D1)
CREATE TABLE IF NOT EXISTS books (
  n        INTEGER PRIMARY KEY,          -- book number, in reading order
  title    TEXT    NOT NULL,
  author   TEXT    NOT NULL DEFAULT '',
  year     INTEGER,
  picker   TEXT    NOT NULL DEFAULT '',
  genres   TEXT    NOT NULL DEFAULT '[]', -- JSON array, first item is Fiction / Non-fiction
  people   TEXT    NOT NULL DEFAULT '[]', -- JSON array of who read it
  blurb    TEXT    NOT NULL DEFAULT '',
  pages    INTEGER,
  edge     TEXT,                          -- hardcover edge colour, #rrggbb
  status   TEXT    NOT NULL DEFAULT 'read', -- next | reading | read | dnf
  cover    TEXT,                          -- covers/N.jpg or an Open Library cover URL
  updated  INTEGER NOT NULL DEFAULT 0
);

-- Small key/value settings, e.g. the picking rotation as JSON
CREATE TABLE IF NOT EXISTS kv (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);
