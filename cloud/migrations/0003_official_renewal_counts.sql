-- Run once on the existing HBEU Borrow D1, before deploying the matching Worker.
-- Additive columns only; no loans or delivery history are overwritten.
-- SQLite ALTER ADD COLUMN without IF NOT EXISTS: do not execute twice.
ALTER TABLE loans ADD COLUMN renew_times INTEGER CHECK (renew_times BETWEEN 0 AND 100);
ALTER TABLE loans ADD COLUMN renew_remaining INTEGER CHECK (renew_remaining BETWEEN 0 AND 100);
