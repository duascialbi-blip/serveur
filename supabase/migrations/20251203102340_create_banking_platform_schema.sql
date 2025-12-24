/*
  # Secure Banking Platform Schema

  1. New Tables
    - `institutions`
      - `id` (uuid, primary key)
      - `name` (text) - Institution name
      - `bic_code` (text, unique) - Bank Identifier Code (SWIFT)
      - `country_code` (text) - ISO country code
      - `created_at` (timestamptz)
      - `is_active` (boolean)
    
    - `users`
      - `id` (uuid, primary key, references auth.users)
      - `institution_id` (uuid, references institutions)
      - `full_name` (text)
      - `email` (text, unique)
      - `role` (text) - admin, operator, viewer
      - `mfa_enabled` (boolean)
      - `last_login` (timestamptz)
      - `is_active` (boolean)
      - `created_at` (timestamptz)
    
    - `messages`
      - `id` (uuid, primary key)
      - `sender_institution_id` (uuid, references institutions)
      - `receiver_institution_id` (uuid, references institutions)
      - `sender_user_id` (uuid, references users)
      - `message_type` (text) - MT103, MT202, MT300, etc.
      - `reference_number` (text, unique)
      - `amount` (numeric)
      - `currency` (text)
      - `message_content` (jsonb) - Encrypted message payload
      - `status` (text) - pending, sent, received, failed
      - `sent_at` (timestamptz)
      - `received_at` (timestamptz)
      - `created_at` (timestamptz)
    
    - `audit_logs`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references users)
      - `action` (text) - login, message_sent, message_viewed, etc.
      - `resource_type` (text) - message, user, institution
      - `resource_id` (uuid)
      - `ip_address` (text)
      - `metadata` (jsonb)
      - `created_at` (timestamptz)
    
    - `sessions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references users)
      - `token_hash` (text) - Hashed JWT token
      - `ip_address` (text)
      - `user_agent` (text)
      - `expires_at` (timestamptz)
      - `created_at` (timestamptz)
      - `last_activity` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Users can only view data from their own institution
    - Admins have additional privileges
    - All actions are logged in audit_logs
    - Session-based access control without cookies
    
  3. Important Notes
    - Message content is stored as JSONB for flexibility
    - All timestamps use timestamptz for accuracy
    - Audit logs are append-only (no updates/deletes)
    - Sessions expire after inactivity
*/

-- Create institutions table
CREATE TABLE IF NOT EXISTS institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  bic_code text UNIQUE NOT NULL,
  country_code text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid REFERENCES institutions(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'viewer',
  mfa_enabled boolean DEFAULT false,
  last_login timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT valid_role CHECK (role IN ('admin', 'operator', 'viewer'))
);

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_institution_id uuid REFERENCES institutions(id) ON DELETE CASCADE,
  receiver_institution_id uuid REFERENCES institutions(id) ON DELETE CASCADE,
  sender_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  message_type text NOT NULL,
  reference_number text UNIQUE NOT NULL,
  amount numeric(20, 2),
  currency text NOT NULL DEFAULT 'USD',
  message_content jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  sent_at timestamptz,
  received_at timestamptz,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT valid_status CHECK (status IN ('pending', 'sent', 'received', 'failed'))
);

-- Create audit_logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  ip_address text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create sessions table
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  ip_address text,
  user_agent text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  last_activity timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_institution ON users(institution_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_institution_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_institution_id);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_messages_reference ON messages(reference_number);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- Enable Row Level Security
ALTER TABLE institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for institutions
CREATE POLICY "Users can view their own institution"
  ON institutions FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT institution_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all institutions"
  ON institutions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for users
CREATE POLICY "Users can view their own profile"
  ON users FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Users can view colleagues in same institution"
  ON users FOR SELECT
  TO authenticated
  USING (
    institution_id IN (
      SELECT institution_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Admins can manage users in their institution"
  ON users FOR ALL
  TO authenticated
  USING (
    institution_id IN (
      SELECT institution_id FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for messages
CREATE POLICY "Users can view messages from their institution"
  ON messages FOR SELECT
  TO authenticated
  USING (
    sender_institution_id IN (
      SELECT institution_id FROM users WHERE id = auth.uid()
    ) OR receiver_institution_id IN (
      SELECT institution_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operators and admins can create messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'operator')
      AND institution_id = sender_institution_id
    )
  );

CREATE POLICY "Admins can update messages from their institution"
  ON messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role = 'admin'
      AND institution_id = sender_institution_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role = 'admin'
      AND institution_id = sender_institution_id
    )
  );

-- RLS Policies for audit_logs
CREATE POLICY "Users can view their own audit logs"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all audit logs from their institution"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u1
      WHERE u1.id = auth.uid() AND u1.role = 'admin'
      AND u1.institution_id IN (
        SELECT institution_id FROM users u2 WHERE u2.id = audit_logs.user_id
      )
    )
  );

CREATE POLICY "System can insert audit logs"
  ON audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- RLS Policies for sessions
CREATE POLICY "Users can view their own sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can manage their own sessions"
  ON sessions FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());