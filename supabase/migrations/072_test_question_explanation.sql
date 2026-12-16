-- 072_test_question_explanation.sql
-- Smarter test creation:
--   1. An optional explanation per question, sent to students after they
--      answer in practice mode ("Correct! … because …").
--   2. A new billed action, `question_extraction`: the AI reads an uploaded
--      past paper and drafts test questions from it.

-- 1. Explanation column.
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS explanation text;

-- 2. Allow the new action in the credit ledger.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'credit_usage_logs'::regclass
      AND conname = 'credit_usage_logs_action_check'
  ) THEN
    ALTER TABLE credit_usage_logs DROP CONSTRAINT credit_usage_logs_action_check;
  END IF;
END $$;

ALTER TABLE credit_usage_logs
  ADD CONSTRAINT credit_usage_logs_action_check
  CHECK (action IN ('ai_chat', 'interactive_form', 'bulk_broadcast', 'sms', 'test_attempt', 'spreadsheet_lookup', 'question_extraction'));

-- 3. Default cost (merge only — never clobber admin-edited values).
UPDATE system_settings
SET value = value || '{"question_extraction": {"credits": 5, "label": "Past Paper Question Extraction"}}'::jsonb,
    updated_at = NOW()
WHERE id = 'credit_costs'
  AND NOT (value ? 'question_extraction');
