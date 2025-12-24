/*
  # Add Realistic Bank Accounts for HSBC and Barclays
  
  1. Changes
    - Add realistic bank accounts for existing institutions
    - HSBC Bank USA accounts with large USD balances
    - Barclays Bank PLC accounts with GBP balances
    - Realistic transaction history
  
  2. Security
    - Maintains existing RLS policies
    - All accounts linked to proper institutions
*/

-- Add HSBC Bank USA accounts
INSERT INTO bank_accounts (institution_id, account_number, account_holder, account_type, currency, balance, swift_code, iban, status)
SELECT 
  id,
  'US3320041234567890123',
  'HSBC Corporate Treasury Division',
  'business',
  'USD',
  9234567.89,
  'MRMDUS33XXX',
  'US33HSBC20041234567890123',
  'active'
FROM institutions
WHERE bic_code = 'MRMDUS33XXX'
ON CONFLICT (account_number) DO NOTHING;

INSERT INTO bank_accounts (institution_id, account_number, account_holder, account_type, currency, balance, swift_code, iban, status)
SELECT 
  id,
  'US3320041234567890456',
  'HSBC International Settlements',
  'business',
  'USD',
  23456789.45,
  'MRMDUS33XXX',
  'US33HSBC20041234567890456',
  'active'
FROM institutions
WHERE bic_code = 'MRMDUS33XXX'
ON CONFLICT (account_number) DO NOTHING;

-- Add Barclays Bank PLC accounts
INSERT INTO bank_accounts (institution_id, account_number, account_holder, account_type, currency, balance, swift_code, iban, status)
SELECT 
  id,
  'GB22BARC20123456789012',
  'Barclays Treasury Operations',
  'business',
  'GBP',
  7890123.67,
  'BARCGB22XXX',
  'GB22BARC20123456789012',
  'active'
FROM institutions
WHERE bic_code = 'BARCGB22XXX'
ON CONFLICT (account_number) DO NOTHING;

INSERT INTO bank_accounts (institution_id, account_number, account_holder, account_type, currency, balance, swift_code, iban, status)
SELECT 
  id,
  'GB22BARC20123456789345',
  'Barclays Corporate Banking',
  'business',
  'GBP',
  12456789.50,
  'BARCGB22XXX',
  'GB22BARC20123456789345',
  'active'
FROM institutions
WHERE bic_code = 'BARCGB22XXX'
ON CONFLICT (account_number) DO NOTHING;

-- Add realistic transaction history for HSBC
INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'credit',
  1500000.00,
  'USD',
  'FT' || to_char(now() - interval '5 days', 'YYYYMMDD') || '001234',
  'Incoming wire transfer - Investment proceeds',
  'DE89370400440532013000',
  'Deutsche Bank AG',
  ba.balance,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%HSBC Corporate Treasury%'
ON CONFLICT (reference_number) DO NOTHING;

INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'debit',
  850000.00,
  'USD',
  'FT' || to_char(now() - interval '3 days', 'YYYYMMDD') || '005678',
  'Outgoing wire transfer - Corporate payment',
  'CH9300762011623852957',
  'UBS Switzerland AG',
  ba.balance - 850000.00,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%HSBC Corporate Treasury%'
ON CONFLICT (reference_number) DO NOTHING;

INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'credit',
  2300000.00,
  'USD',
  'FT' || to_char(now() - interval '1 day', 'YYYYMMDD') || '009876',
  'Customer payment - Large corporate settlement',
  'FR1420041010050500013M02606',
  'BNP Paribas SA',
  ba.balance + 2300000.00,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%HSBC International Settlements%'
ON CONFLICT (reference_number) DO NOTHING;

-- Add transactions for Barclays
INSERT INTO account_transactions (account_id, transaction_type, amount, currency, reference_number, description, counterparty_account, counterparty_name, balance_after, swift_message_type, status)
SELECT 
  ba.id,
  'credit',
  950000.00,
  'GBP',
  'FT' || to_char(now() - interval '4 days', 'YYYYMMDD') || '012345',
  'International payment receipt',
  'NL91ABNA0417164300',
  'ABN AMRO Bank N.V.',
  ba.balance,
  'MT103',
  'completed'
FROM bank_accounts ba
WHERE ba.account_holder LIKE '%Barclays Treasury Operations%'
ON CONFLICT (reference_number) DO NOTHING;
