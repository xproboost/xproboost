-- Enforce valid append-only wallet ledger snapshots and withdrawal event deltas.
-- This migration is additive and must be tested locally before any production rollout.

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'wallet_ledger_balance_snapshot_nonnegative'
      AND conrelid = 'private.wallet_ledger_entries'::regclass
  ) THEN
    ALTER TABLE private.wallet_ledger_entries
      ADD CONSTRAINT wallet_ledger_balance_snapshot_nonnegative
      CHECK (balance_after >= 0 AND reserved_after >= 0 AND reserved_after <= balance_after)
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'wallet_ledger_withdrawal_event_shape'
      AND conrelid = 'private.wallet_ledger_entries'::regclass
  ) THEN
    ALTER TABLE private.wallet_ledger_entries
      ADD CONSTRAINT wallet_ledger_withdrawal_event_shape
      CHECK (
        (
          event_type = 'booster_earning'
          AND reference_type = 'order'
          AND reference_id IS NULL
          AND order_id IS NOT NULL
          AND amount >= 0
          AND reserved_delta = 0
        )
        OR
        (
          reference_type = 'withdrawal'
          AND (
            (event_type = 'withdrawal_reserved' AND amount = 0 AND reserved_delta > 0)
            OR (event_type = 'withdrawal_paid' AND amount < 0 AND reserved_delta < 0 AND amount = reserved_delta)
            OR (event_type = 'withdrawal_released' AND amount = 0 AND reserved_delta < 0)
          )
        )
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'wallet_ledger_idempotency_key_nonblank'
      AND conrelid = 'private.wallet_ledger_entries'::regclass
  ) THEN
    ALTER TABLE private.wallet_ledger_entries
      ADD CONSTRAINT wallet_ledger_idempotency_key_nonblank
      CHECK (length(btrim(idempotency_key)) > 0)
      NOT VALID;
  END IF;
END;
$migration$;

ALTER TABLE private.wallet_ledger_entries
  VALIDATE CONSTRAINT wallet_ledger_balance_snapshot_nonnegative;
ALTER TABLE private.wallet_ledger_entries
  VALIDATE CONSTRAINT wallet_ledger_withdrawal_event_shape;
ALTER TABLE private.wallet_ledger_entries
  VALIDATE CONSTRAINT wallet_ledger_idempotency_key_nonblank;
