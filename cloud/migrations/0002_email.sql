-- Cloud email migration 0002; safe, additive, and idempotent.
-- Do not drop or modify the original loans, settings or delivery_days tables.
CREATE TABLE IF NOT EXISTS mail_events (
  event_key TEXT PRIMARY KEY NOT NULL,
  loan_key TEXT NOT NULL,
  due_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('due','renewal','test')),
  event_day TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending','sending','sent')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL DEFAULT '',
  lease_until TEXT NOT NULL DEFAULT '',
  sent_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_mail_events_state ON mail_events(state,event_day,next_attempt_at);
