-- WhatsApp can deliver the same message twice within milliseconds, which
-- slipped past the application-level check and saved (and answered) it twice.
-- Let the database reject the second copy.

-- Existing extra copies are kept; only their WhatsApp ID is cleared so the
-- unique index can be created. Nothing is deleted.
UPDATE messages m
SET message_id = NULL
FROM (
  SELECT id,
         row_number() OVER (PARTITION BY conversation_id, message_id ORDER BY created_at, id) AS copy
  FROM messages
  WHERE message_id IS NOT NULL
) d
WHERE m.id = d.id AND d.copy > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_messages_conversation_message_id
  ON messages (conversation_id, message_id)
  WHERE message_id IS NOT NULL;
