-- Seed default staff users for E2E/manual testing on a fresh database.
-- Idempotent: will only insert missing users/links.
--
-- IMPORTANT: change passwords after first login in any non-demo environment.
-- Passwords are stored as BCrypt hashes via pgcrypto `crypt(..., gen_salt('bf'))`.

DO $$
DECLARE
  admin_email   CITEXT := 'admin@aigym.pro';
  coach_email   CITEXT := 'coach@aigym.pro';
  support_email CITEXT := 'support@aigym.pro';
BEGIN
  -- Admin
  INSERT INTO users (email, password_hash, is_email_verified, status)
  VALUES (admin_email, crypt('Admin123!', gen_salt('bf')), TRUE, 'ACTIVE')
  ON CONFLICT (email) DO NOTHING;

  -- Coach
  INSERT INTO users (email, password_hash, is_email_verified, status)
  VALUES (coach_email, crypt('Coach123!', gen_salt('bf')), TRUE, 'ACTIVE')
  ON CONFLICT (email) DO NOTHING;

  -- Support
  INSERT INTO users (email, password_hash, is_email_verified, status)
  VALUES (support_email, crypt('Support123!', gen_salt('bf')), TRUE, 'ACTIVE')
  ON CONFLICT (email) DO NOTHING;

  -- Profiles (optional, safe if already exist)
  INSERT INTO profiles (user_id, first_name, last_name)
  SELECT u.id, 'Admin', 'User'
  FROM users u
  WHERE u.email = admin_email
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO profiles (user_id, first_name, last_name)
  SELECT u.id, 'Coach', 'User'
  FROM users u
  WHERE u.email = coach_email
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO profiles (user_id, first_name, last_name)
  SELECT u.id, 'Support', 'User'
  FROM users u
  WHERE u.email = support_email
  ON CONFLICT (user_id) DO NOTHING;

  -- User roles
  INSERT INTO user_roles (user_id, role_id)
  SELECT u.id, r.id
  FROM users u
  JOIN roles r ON r.code = 'ADMIN'
  WHERE u.email = admin_email
    AND NOT EXISTS (
      SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role_id = r.id
    );

  INSERT INTO user_roles (user_id, role_id)
  SELECT u.id, r.id
  FROM users u
  JOIN roles r ON r.code = 'COACH'
  WHERE u.email = coach_email
    AND NOT EXISTS (
      SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role_id = r.id
    );

  INSERT INTO user_roles (user_id, role_id)
  SELECT u.id, r.id
  FROM users u
  JOIN roles r ON r.code = 'SUPPORT'
  WHERE u.email = support_email
    AND NOT EXISTS (
      SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role_id = r.id
    );
END $$;

