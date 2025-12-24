/*
  # Add Unique Reference Constraint and Transaction Improvements
  
  1. Changes
    - Add unique constraint to swift_transactions.reference_number
    - Add index on reference_number for faster lookups
    - Add transaction sequence counter for better reference generation
    
  2. Security
    - Maintains existing RLS policies
*/

-- Add unique constraint to reference_number
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'swift_transactions_reference_number_key'
  ) THEN
    ALTER TABLE swift_transactions 
    ADD CONSTRAINT swift_transactions_reference_number_key 
    UNIQUE (reference_number);
  END IF;
END $$;

-- Create index for faster reference lookups
CREATE INDEX IF NOT EXISTS idx_swift_transactions_reference_number 
ON swift_transactions(reference_number);

-- Create a sequence counter for unique transaction numbering
CREATE SEQUENCE IF NOT EXISTS swift_transaction_counter START 100000;