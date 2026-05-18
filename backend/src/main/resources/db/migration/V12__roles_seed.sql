-- Ensure all role codes exist (idempotent).
-- Some roles are inserted in earlier migrations; this migration guarantees the final set.

INSERT INTO roles (id, code, name)
VALUES
  (gen_random_uuid(), 'USER', 'User'),
  (gen_random_uuid(), 'COACH', 'Coach'),
  (gen_random_uuid(), 'SUPPORT', 'Support'),
  (gen_random_uuid(), 'ADMIN', 'Administrator')
ON CONFLICT (code) DO NOTHING;

