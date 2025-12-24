/*
  # Add User Bank Account Fields

  1. Changes to bank_accounts table
    - Add `user_id` (uuid) - Optional foreign key to auth.users for personal accounts
    - Add `bank_name` (text) - Name of the bank
    - Add `bank_address` (text) - Physical address of the bank
    - Make institution_id nullable to support personal accounts

  2. Security
    - Update RLS policies to allow users to view their own personal accounts
    - Add policies for users to manage their personal bank accounts

  3. Notes
    - Personal accounts will have user_id set and institution_id null
    - Institutional accounts will have institution_id set and user_id null
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bank_accounts' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE bank_accounts ADD COLUMN user_id uuid REFERENCES auth.users(id);
    ALTER TABLE bank_accounts ADD COLUMN bank_name text DEFAULT '';
    ALTER TABLE bank_accounts ADD COLUMN bank_address text DEFAULT '';
    
    ALTER TABLE bank_accounts ALTER COLUMN institution_id DROP NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users view own personal accounts"
    ON bank_accounts FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users insert own personal accounts"
    ON bank_accounts FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users update own personal accounts"
    ON bank_accounts FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users delete own personal accounts"
    ON bank_accounts FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
