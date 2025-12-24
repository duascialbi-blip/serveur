/*
  # Fix RLS Recursion - Final Solution

  1. Changes
    - Drop ALL existing RLS policies
    - Create simple, non-recursive policies
    - Use auth.uid() directly without subqueries on same table
  
  2. Security
    - Users can only view their own profile
    - Disable colleague viewing to prevent recursion
    - Keep policies simple and secure
*/

-- Drop ALL users table policies
DROP POLICY IF EXISTS "Users can view own profile" ON users;
DROP POLICY IF EXISTS "Users can view colleagues" ON users;
DROP POLICY IF EXISTS "Users can update own data" ON users;
DROP POLICY IF EXISTS "Admins can insert users" ON users;

-- Create single simple SELECT policy
CREATE POLICY "Users view own profile only"
  ON users FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- Allow updates to own profile only
CREATE POLICY "Users update own profile only"
  ON users FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Allow inserts for new signups (public access for registration)
CREATE POLICY "Public can insert users"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());
