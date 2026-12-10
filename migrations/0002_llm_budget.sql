-- Daily LLM budget for the public demo endpoints.
-- One row per day per demo; the worker increments it with an upsert and
-- treats a missing table as "no cap" so a DB hiccup never breaks a demo.

CREATE TABLE IF NOT EXISTS potok_llm_budget (
  day   TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cartridge_llm_budget (
  day   TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);
