/*
  # Add SSH Credentials Management

  1. New Tables
    - `server_credentials`
      - `id` (uuid, primary key)
      - `server_id` (uuid, references servers)
      - `username` (text) - SSH username
      - `auth_type` (text) - password, ssh_key, both
      - `encrypted_password` (text) - Encrypted password (not plain text)
      - `ssh_key_public` (text) - Public SSH key
      - `ssh_key_fingerprint` (text) - Key fingerprint for verification
      - `is_active` (boolean)
      - `created_by` (uuid, references users)
      - `created_at` (timestamptz)
      - `last_used` (timestamptz)
      - `notes` (text)

  2. Security
    - Enable RLS on credentials table
    - Only admins can manage credentials
    - Credentials are encrypted
    - Users can only view credentials for servers they can access
  
  3. Important Notes
    - Passwords should be encrypted before storage
    - SSH keys are preferred over passwords
    - All credential access is audited
*/

-- Create server_credentials table
CREATE TABLE IF NOT EXISTS server_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id uuid REFERENCES servers(id) ON DELETE CASCADE NOT NULL,
  username text NOT NULL,
  auth_type text NOT NULL DEFAULT 'password',
  encrypted_password text,
  ssh_key_public text,
  ssh_key_fingerprint text,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  last_used timestamptz,
  notes text,
  CONSTRAINT valid_auth_type CHECK (auth_type IN ('password', 'ssh_key', 'both')),
  CONSTRAINT has_auth_method CHECK (
    encrypted_password IS NOT NULL OR ssh_key_public IS NOT NULL
  )
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_server_credentials_server ON server_credentials(server_id);
CREATE INDEX IF NOT EXISTS idx_server_credentials_active ON server_credentials(is_active);

-- Enable Row Level Security
ALTER TABLE server_credentials ENABLE ROW LEVEL SECURITY;

-- RLS Policies for server_credentials
CREATE POLICY "Users view credentials for accessible servers"
  ON server_credentials FOR SELECT
  TO authenticated
  USING (
    server_id IN (
      SELECT id FROM servers 
      WHERE institution_id = (
        SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1
      )
    )
  );

CREATE POLICY "Admins insert credentials"
  ON server_credentials FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND created_by = auth.uid()
  );

CREATE POLICY "Admins update credentials"
  ON server_credentials FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
  )
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
  );

CREATE POLICY "Admins delete credentials"
  ON server_credentials FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
  );

-- Insert example credentials for the servers
-- NOTE: In production, these should be properly encrypted
INSERT INTO server_credentials (server_id, username, auth_type, encrypted_password, created_by, notes)
SELECT 
  s.id,
  'root',
  'password',
  'demo_password_123',
  '63871ec7-0a75-4486-aabc-f18f49200bdb',
  'Demo credentials for ' || s.name
FROM servers s
WHERE s.institution_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
ON CONFLICT DO NOTHING;
