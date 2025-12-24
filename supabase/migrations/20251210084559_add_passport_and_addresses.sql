/*
  # Add Passport and Additional Addresses

  1. Changes to profiles table
    - Add passport information fields:
      - `passport_number` (text) - Passport document number
      - `passport_country` (text) - Country of issuance
      - `passport_issue_date` (date) - Date of issue
      - `passport_expiry_date` (date) - Expiry date
      - `passport_place_of_birth` (text) - Place of birth
      - `passport_image_url` (text) - URL to passport image
    - Add secondary address fields:
      - `address_australia` (text) - Australian address
      - `city_australia` (text) - Australian city
      - `postal_code_australia` (text) - Australian postal code
      - `address_germany` (text) - German address
      - `city_germany` (text) - German city
      - `postal_code_germany` (text) - German postal code
      - `company_germany` (text) - German company name
      - `company_germany_registration` (text) - German company registration number

  2. Notes
    - All fields have default empty strings for convenience
    - Passport image will be stored in Supabase storage and URL saved here
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'passport_number'
  ) THEN
    ALTER TABLE profiles ADD COLUMN passport_number text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN passport_country text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN passport_issue_date date;
    ALTER TABLE profiles ADD COLUMN passport_expiry_date date;
    ALTER TABLE profiles ADD COLUMN passport_place_of_birth text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN passport_image_url text DEFAULT '';
    
    ALTER TABLE profiles ADD COLUMN address_australia text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN city_australia text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN postal_code_australia text DEFAULT '';
    
    ALTER TABLE profiles ADD COLUMN address_germany text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN city_germany text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN postal_code_germany text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN company_germany text DEFAULT '';
    ALTER TABLE profiles ADD COLUMN company_germany_registration text DEFAULT '';
  END IF;
END $$;
