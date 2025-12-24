/*
  # Fix Servers and Messages RLS Policies

  1. Changes
    - Simplify server policies to avoid recursion
    - Simplify message policies
    - Ensure efficient policy execution
  
  2. Security
    - Maintain proper access control
    - Prevent infinite recursion
*/

-- Drop and recreate servers policies
DROP POLICY IF EXISTS "Users can view servers from their institution" ON servers;
DROP POLICY IF EXISTS "Admins can insert servers for their institution" ON servers;
DROP POLICY IF EXISTS "Admins can update servers in their institution" ON servers;

CREATE POLICY "Users view servers"
  ON servers FOR SELECT
  TO authenticated
  USING (
    institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Admins insert servers"
  ON servers FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Admins update servers"
  ON servers FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  )
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

-- Drop and recreate messages policies
DROP POLICY IF EXISTS "Users can view messages from their institution" ON messages;
DROP POLICY IF EXISTS "Operators and admins can create messages" ON messages;
DROP POLICY IF EXISTS "Admins can update messages from their institution" ON messages;

CREATE POLICY "Users view messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    sender_institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
    OR receiver_institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Operators insert messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
    AND sender_institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Admins update messages"
  ON messages FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND sender_institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  )
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND sender_institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

-- Drop and recreate server_connections policies  
DROP POLICY IF EXISTS "Users can view their own connections" ON server_connections;
DROP POLICY IF EXISTS "Admins can view all connections from their institution" ON server_connections;
DROP POLICY IF EXISTS "Users can create their own connections" ON server_connections;
DROP POLICY IF EXISTS "Users can update their own connections" ON server_connections;

CREATE POLICY "Users view own connections"
  ON server_connections FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
  );

CREATE POLICY "Users insert connections"
  ON server_connections FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users update own connections"
  ON server_connections FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
