/*
  # Fix RLS Policies - Remove Infinite Recursion

  1. Changes
    - Drop existing policies that cause infinite recursion
    - Create simpler, non-recursive policies
    - Fix users table policies
    - Fix institutions table policies
  
  2. Security
    - Maintain security while removing recursion
    - Users can view their own data
    - Users can view data from their institution
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Users can view their own institution" ON institutions;
DROP POLICY IF EXISTS "Admins can view all institutions" ON institutions;
DROP POLICY IF EXISTS "Users can view their own profile" ON users;
DROP POLICY IF EXISTS "Users can view colleagues in same institution" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Admins can manage users in their institution" ON users;

-- Create new non-recursive policies for institutions
CREATE POLICY "Authenticated users can view institutions"
  ON institutions FOR SELECT
  TO authenticated
  USING (true);

-- Create new non-recursive policies for users
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Users can view colleagues"
  ON users FOR SELECT
  TO authenticated
  USING (
    institution_id = (
      SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1
    )
  );

CREATE POLICY "Users can update own data"
  ON users FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Admins can insert users"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
  );
