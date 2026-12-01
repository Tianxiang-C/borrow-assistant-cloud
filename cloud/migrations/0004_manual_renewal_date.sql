-- Additive V2 migration; existing records and V1 reminders remain valid.
ALTER TABLE loans ADD COLUMN renewal_date TEXT;
