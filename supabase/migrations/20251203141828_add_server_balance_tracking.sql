/*
  # Add Balance Tracking to Servers
  
  1. Changes
    - Add `balance` column to servers table to track available funds
    - Add `currency` column to servers table (default EUR)
    - Add `balance_last_updated` timestamp column
    - Update existing servers with initial balances
  
  2. Security
    - No RLS changes needed (existing policies apply)
*/

-- Add balance tracking columns to servers table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'servers' AND column_name = 'balance'
  ) THEN
    ALTER TABLE servers ADD COLUMN balance DECIMAL(20, 2) DEFAULT 0.00;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'servers' AND column_name = 'currency'
  ) THEN
    ALTER TABLE servers ADD COLUMN currency VARCHAR(3) DEFAULT 'EUR';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'servers' AND column_name = 'balance_last_updated'
  ) THEN
    ALTER TABLE servers ADD COLUMN balance_last_updated TIMESTAMPTZ DEFAULT now();
  END IF;
END $$;

-- Update Deutsche Bank server with 80 billion EUR
UPDATE servers 
SET 
  balance = 80000000000.00,
  currency = 'EUR',
  balance_last_updated = now()
WHERE ip_address = '193.150.166.24' AND port = 22;

-- Update other servers with sample balances
UPDATE servers 
SET 
  balance = 50000000000.00,
  currency = 'USD',
  balance_last_updated = now()
WHERE institution_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
