/*
  # Add Server Dashboard and Messaging System
  
  1. New Tables
    - `server_messages`
      - `id` (uuid, primary key)
      - `server_id` (uuid, references servers)
      - `user_id` (uuid, references auth.users)
      - `message_type` (text) - INFO, WARNING, ALERT, TRANSACTION
      - `title` (text)
      - `message` (text)
      - `is_read` (boolean)
      - `metadata` (jsonb) - additional data like transaction_id
      - `created_at` (timestamptz)
      
  2. Changes to Existing Tables
    - Add `status` field to `swift_transactions` if not exists (PENDING, APPROVED, BLOCKED, REFUNDED, COMPLETED)
    - Add `approved_at`, `approved_by`, `blocked_at`, `blocked_by`, `refunded_at`, `refunded_by` fields
    
  3. Security
    - Enable RLS on `server_messages` table
    - Add policies for authenticated users to read their own messages
    - Add policies for users to update their own messages (mark as read)
*/

-- Create server_messages table
CREATE TABLE IF NOT EXISTS server_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id uuid REFERENCES servers(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  message_type text NOT NULL DEFAULT 'INFO',
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean DEFAULT false,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Add status tracking columns to swift_transactions if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'approved_at'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN approved_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'approved_by'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN approved_by text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'blocked_at'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN blocked_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'blocked_by'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN blocked_by text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN refunded_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'refunded_by'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN refunded_by text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'swift_transactions' AND column_name = 'status_notes'
  ) THEN
    ALTER TABLE swift_transactions ADD COLUMN status_notes text;
  END IF;
END $$;

-- Enable RLS on server_messages
ALTER TABLE server_messages ENABLE ROW LEVEL SECURITY;

-- Policies for server_messages
CREATE POLICY "Users can view their own server messages"
  ON server_messages FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own server messages"
  ON server_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own server messages"
  ON server_messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own server messages"
  ON server_messages FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_server_messages_server_id ON server_messages(server_id);
CREATE INDEX IF NOT EXISTS idx_server_messages_user_id ON server_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_server_messages_is_read ON server_messages(is_read);
CREATE INDEX IF NOT EXISTS idx_server_messages_created_at ON server_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_swift_transactions_status ON swift_transactions(status);
CREATE INDEX IF NOT EXISTS idx_swift_transactions_server_id ON swift_transactions(server_id);