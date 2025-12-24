/*
  # Add SWIFT Banking Accounts System
  
  1. New Tables
    - `bank_accounts`
      - `id` (uuid, primary key)
      - `institution_id` (uuid, foreign key to institutions)
      - `account_number` (text, unique)
      - `account_holder` (text)
      - `account_type` (text: checking, savings, business)
      - `currency` (text)
      - `balance` (decimal)
      - `swift_code` (text)
      - `iban` (text)
      - `status` (text: active, frozen, closed)
      - `is_active` (boolean)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `account_transactions`
      - `id` (uuid, primary key)
      - `account_id` (uuid, foreign key to bank_accounts)
      - `transaction_type` (text: credit, debit, transfer)
      - `amount` (decimal)
      - `currency` (text)
      - `reference_number` (text)
      - `description` (text)
      - `counterparty_account` (text)
      - `counterparty_name` (text)
      - `balance_after` (decimal)
      - `swift_message_type` (text: MT103, MT202, MT900, MT910)
      - `status` (text)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Users can view accounts from their institution
    - Admins can manage accounts from their institution
    
  3. Sample Data
    - Create accounts with large balances ($9M+)
    - Add realistic transaction history
*/

CREATE TABLE IF NOT EXISTS bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES institutions(id) NOT NULL,
  account_number text UNIQUE NOT NULL,
  account_holder text NOT NULL,
  account_type text NOT NULL DEFAULT 'checking',
  currency text NOT NULL DEFAULT 'USD',
  balance decimal(20, 2) NOT NULL DEFAULT 0,
  swift_code text,
  iban text,
  status text NOT NULL DEFAULT 'active',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS account_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES bank_accounts(id) NOT NULL,
  transaction_type text NOT NULL,
  amount decimal(20, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  reference_number text UNIQUE NOT NULL,
  description text,
  counterparty_account text,
  counterparty_name text,
  balance_after decimal(20, 2) NOT NULL,
  swift_message_type text,
  status text NOT NULL DEFAULT 'completed',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view accounts from their institution"
  ON bank_accounts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.institution_id = bank_accounts.institution_id
    )
  );

CREATE POLICY "Admins insert accounts"
  ON bank_accounts FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
      AND users.institution_id = bank_accounts.institution_id
    )
  );

CREATE POLICY "Admins update accounts"
  ON bank_accounts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
      AND users.institution_id = bank_accounts.institution_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
      AND users.institution_id = bank_accounts.institution_id
    )
  );

CREATE POLICY "Users view transactions from their institution accounts"
  ON account_transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM bank_accounts
      JOIN users ON users.institution_id = bank_accounts.institution_id
      WHERE bank_accounts.id = account_transactions.account_id
      AND users.id = auth.uid()
    )
  );

CREATE POLICY "System insert transactions"
  ON account_transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM bank_accounts
      JOIN users ON users.institution_id = bank_accounts.institution_id
      WHERE bank_accounts.id = account_transactions.account_id
      AND users.id = auth.uid()
    )
  );

-- Insert sample accounts with large balances
INSERT INTO bank_accounts (institution_id, account_number, account_holder, account_type, currency, balance, swift_code, iban, status)
SELECT 
  id,
  CASE 
    WHEN name = 'Demo Bank International' THEN 'US4521789456123456'
    WHEN name = 'Atlantic Financial Corp' THEN 'GB8921456789234567'
    WHEN name = 'Pacific Banking Group' THEN 'SG7634567892345678'
    WHEN name = 'Nordic Capital Bank' THEN 'SE5645678923456789'
  END,
  CASE 
    WHEN name = 'Demo Bank International' THEN 'Demo Bank - Corporate Treasury'
    WHEN name = 'Atlantic Financial Corp' THEN 'Atlantic Financial - Reserve Fund'
    WHEN name = 'Pacific Banking Group' THEN 'Pacific Banking - Main Operations'
    WHEN name = 'Nordic Capital Bank' THEN 'Nordic Capital - Investment Portfolio'
  END,
  'business',
  CASE 
    WHEN name = 'Demo Bank International' THEN 'USD'
    WHEN name = 'Atlantic Financial Corp' THEN 'GBP'
    WHEN name = 'Pacific Banking Group' THEN 'SGD'
    WHEN name = 'Nordic Capital Bank' THEN 'EUR'
  END,
  CASE 
    WHEN name = 'Demo Bank International' THEN 9234567.89
    WHEN name = 'Atlantic Financial Corp' THEN 12456789.50
    WHEN name = 'Pacific Banking Group' THEN 8765432.10
    WHEN name = 'Nordic Capital Bank' THEN 15234567.25
  END,
  bic_code,
  CASE 
    WHEN name = 'Demo Bank International' THEN 'US45DEMO21789456123456'
    WHEN name = 'Atlantic Financial Corp' THEN 'GB89ATLN21456789234567'
    WHEN name = 'Pacific Banking Group' THEN 'SG76PACI34567892345678'
    WHEN name = 'Nordic Capital Bank' THEN 'SE56NORD45678923456789'
  END,
  'active'
FROM institutions
WHERE name IN ('Demo Bank International', 'Atlantic Financial Corp', 'Pacific Banking Group', 'Nordic Capital Bank');

-- Add secondary accounts
INSERT INTO bank_accounts (institution_id, account_number, account_holder, account_type, currency, balance, swift_code, iban, status)
SELECT 
  id,
  CASE 
    WHEN name = 'Demo Bank International' THEN 'US4521789456789012'
    WHEN name = 'Atlantic Financial Corp' THEN 'GB8921456789876543'
  END,
  CASE 
    WHEN name = 'Demo Bank International' THEN 'Demo Bank - Customer Deposits'
    WHEN name = 'Atlantic Financial Corp' THEN 'Atlantic Financial - Trading Desk'
  END,
  'business',
  CASE 
    WHEN name = 'Demo Bank International' THEN 'USD'
    WHEN name = 'Atlantic Financial Corp' THEN 'EUR'
  END,
  CASE 
    WHEN name = 'Demo Bank International' THEN 23456789.45
    WHEN name = 'Atlantic Financial Corp' THEN 7890123.67
  END,
  bic_code,
  CASE 
    WHEN name = 'Demo Bank International' THEN 'US45DEMO21789456789012'
    WHEN name = 'Atlantic Financial Corp' THEN 'GB89ATLN21456789876543'
  END,
  'active'
FROM institutions
WHERE name IN ('Demo Bank International', 'Atlantic Financial Corp');

-- Insert sample transaction history
INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'credit',
  1500000.00,
  ba.currency,
  'FT' || to_char(now() - interval '5 days', 'YYYYMMDD') || '001234',
  'Incoming wire transfer - Investment proceeds',
  'DE89370400440532013000',
  'Global Investment Partners',
  ba.balance,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%Treasury%'
LIMIT 1;

INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'debit',
  850000.00,
  ba.currency,
  'FT' || to_char(now() - interval '3 days', 'YYYYMMDD') || '005678',
  'Outgoing wire transfer - Payment to supplier',
  'CH9300762011623852957',
  'Swiss Manufacturing Ltd',
  ba.balance - 850000.00,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%Treasury%'
LIMIT 1;

INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'credit',
  2300000.00,
  ba.currency,
  'FT' || to_char(now() - interval '1 day', 'YYYYMMDD') || '009876',
  'Customer payment - Large corporate client',
  'FR1420041010050500013M02606',
  'French Industrial Corp',
  ba.balance + 2300000.00,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%Deposits%'
LIMIT 1;

CREATE INDEX IF NOT EXISTS idx_bank_accounts_institution ON bank_accounts(institution_id);
CREATE INDEX IF NOT EXISTS idx_account_transactions_account ON account_transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_account_transactions_created ON account_transactions(created_at DESC);
