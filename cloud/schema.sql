-- Single-user private reminder data, including book metadata and optional barcodes.
-- Never store passwords, raw authentication cookies or original screenshots here.
CREATE TABLE IF NOT EXISTS loans (
  loan_key TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  barcode TEXT NOT NULL DEFAULT '',
  returned_date TEXT NOT NULL DEFAULT '',
  loan_date TEXT,
  due_date TEXT NOT NULL,
  first_due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','returned')),
  source TEXT NOT NULL CHECK (source IN ('mac_sync','manual')),
  confirmed_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  renewal_changed INTEGER NOT NULL DEFAULT 0,
  renewal_notified INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_loans_status_due ON loans(status,due_date);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS delivery_days (
  day TEXT PRIMARY KEY NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending','sending','sent')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL DEFAULT '',
  lease_until TEXT NOT NULL DEFAULT '',
  sent_at TEXT
);
