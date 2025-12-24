/*
  # Add Transaction Documents Table

  1. New Tables
    - `transaction_documents`
      - `id` (uuid, primary key)
      - `transaction_id` (uuid, foreign key to swift_transactions)
      - `document_type` (text) - Type of document (e.g., 'debit_note', 'credit_note')
      - `document_number` (text) - Unique document reference number
      - `pdf_data` (text) - Base64 encoded PDF data
      - `generated_at` (timestamptz) - When the document was generated
      - `generated_by` (uuid) - User who approved the transaction
      - `server_id` (uuid, foreign key to servers) - Server that processed the transaction
      - `metadata` (jsonb) - Additional document metadata
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `transaction_documents` table
    - Add policies for authenticated users to view documents from their institution
    - Users can create documents for servers in their institution
*/

CREATE TABLE IF NOT EXISTS transaction_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid REFERENCES swift_transactions(id) ON DELETE CASCADE NOT NULL,
  document_type text NOT NULL DEFAULT 'debit_note',
  document_number text NOT NULL UNIQUE,
  pdf_data text NOT NULL,
  generated_at timestamptz DEFAULT now() NOT NULL,
  generated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  server_id uuid REFERENCES servers(id) ON DELETE CASCADE NOT NULL,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transaction_documents_transaction_id ON transaction_documents(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_documents_server_id ON transaction_documents(server_id);
CREATE INDEX IF NOT EXISTS idx_transaction_documents_generated_at ON transaction_documents(generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_transaction_documents_document_number ON transaction_documents(document_number);

ALTER TABLE transaction_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view documents for servers in their institution"
  ON transaction_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM servers s
      JOIN users u ON u.institution_id = s.institution_id
      WHERE s.id = transaction_documents.server_id
      AND u.id = auth.uid()
    )
  );

CREATE POLICY "Users can create documents for servers in their institution"
  ON transaction_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM servers s
      JOIN users u ON u.institution_id = s.institution_id
      WHERE s.id = transaction_documents.server_id
      AND u.id = auth.uid()
    )
  );
