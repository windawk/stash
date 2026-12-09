-- Add per-space custom container types JSON column
ALTER TABLE spaces ADD COLUMN container_types_json TEXT NULL;
