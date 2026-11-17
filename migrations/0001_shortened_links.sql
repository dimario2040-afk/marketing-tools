-- AdMatic — shortened links
-- Mirrors the table the Express app creates (src/services/shortener.js),
-- so the same short codes resolve on both hosting targets.

CREATE TABLE IF NOT EXISTS shortened_links (
  id          TEXT PRIMARY KEY,
  original_url TEXT NOT NULL,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_shortened_links_created_at
  ON shortened_links (created_at DESC);
