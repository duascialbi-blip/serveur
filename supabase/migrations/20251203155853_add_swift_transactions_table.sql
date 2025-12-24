/*
  # SWIFT Transactions Table

  1. New Tables
    - `swift_transactions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `server_id` (uuid, foreign key to servers)
      - `reference_number` (text, unique transaction reference)
      - `message_id` (text, SWIFT message ID)
      - `trn_number` (text, transaction reference number)
      - `sender_name` (text)
      - `sender_account` (text)
      - `sender_bic` (text)
      - `receiver_name` (text)
      - `receiver_account` (text)
      - `receiver_bic` (text, nullable)
      - `amount` (numeric)
      - `currency` (text)
      - `description` (text)
      - `message_type` (text, MT103/MT202)
      - `status` (text, default 'PENDING')
      - `pdf_data` (text, base64 encoded PDF)
      - `created_at` (timestamptz)
      - `settlement_date` (date)
      
  2. Security
    - Enable RLS on `swift_transactions` table
    - Add policies for authenticated users to manage their own transactions
*/

CREATE TABLE IF NOT EXISTS swift_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  server_id uuid REFERENCES servers(id) NOT NULL,
  reference_number text UNIQUE NOT NULL,
  message_id text NOT NULL,
  trn_number text NOT NULL,
  sender_name text NOT NULL,
  sender_account text NOT NULL,
  sender_bic text NOT NULL,
  receiver_name text NOT NULL,
  receiver_account text NOT NULL,
  receiver_bic text,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'EUR',
  description text NOT NULL,
  message_type text NOT NULL DEFAULT 'MT103',
  status text NOT NULL DEFAULT 'PENDING',
  pdf_data text NOT NULL,
  created_at timestamptz DEFAULT now(),
  settlement_date date DEFAULT CURRENT_DATE
);

ALTER TABLE swift_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own swift transactions"
  ON swift_transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own swift transactions"
  ON swift_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own swift transactions"
  ON swift_transactions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own swift transactions"
  ON swift_transactions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_swift_transactions_user_id ON swift_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_swift_transactions_reference ON swift_transactions(reference_number);
CREATE INDEX IF NOT EXISTS idx_swift_transactions_server_id ON swift_transactions(server_id);