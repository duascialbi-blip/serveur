-- Demo User Setup Instructions
--
-- To create a demo user, you need to:
-- 1. Sign up through the application UI, OR
-- 2. Use Supabase Dashboard to create a user manually
--
-- Standard Demo Credentials:
-- Email: demo@demobank.com
-- Password: Demo123!@#
--
-- After creating the auth user, run this SQL to complete the profile:

INSERT INTO users (id, institution_id, full_name, email, role, mfa_enabled, is_active)
VALUES (
  '{{AUTH_USER_ID}}',  -- Replace with the actual auth.users ID after signup
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'Demo User',
  'demo@demobank.com',
  'admin',
  false,
  true
)
ON CONFLICT (email) DO UPDATE SET
  institution_id = EXCLUDED.institution_id,
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role;
