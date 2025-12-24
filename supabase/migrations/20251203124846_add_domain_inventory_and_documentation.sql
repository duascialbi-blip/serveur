/*
  # Add Domain Inventory and Infrastructure Documentation

  1. New Tables
    - `domains`
      - `id` (uuid, primary key)
      - `server_id` (uuid, references servers) - Link domains to servers
      - `domain_name` (text) - Full domain name
      - `domain_type` (text) - primary, subdomain, alias, redirect
      - `is_active` (boolean) - Whether domain is currently active
      - `ssl_enabled` (boolean) - SSL/TLS status
      - `ssl_expires_at` (timestamptz) - SSL certificate expiration
      - `dns_provider` (text) - DNS hosting provider
      - `registrar` (text) - Domain registrar
      - `registered_at` (timestamptz) - Domain registration date
      - `expires_at` (timestamptz) - Domain expiration date
      - `notes` (text) - Additional notes
      - `created_by` (uuid, references users)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `infrastructure_docs`
      - `id` (uuid, primary key)
      - `institution_id` (uuid, references institutions)
      - `title` (text) - Document title
      - `doc_type` (text) - setup, troubleshooting, architecture, runbook, policy
      - `content` (text) - Markdown content
      - `tags` (text[]) - Searchable tags
      - `related_server_id` (uuid, references servers) - Optional server link
      - `related_domain_id` (uuid, references domains) - Optional domain link
      - `is_published` (boolean) - Published status
      - `version` (integer) - Document version number
      - `created_by` (uuid, references users)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `last_reviewed_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Users can view domains/docs for their institution
    - Only admins and operators can create/update
    - All changes are tracked

  3. Important Notes
    - Domains are linked to servers for infrastructure mapping
    - Documentation supports markdown format
    - Tags enable efficient searching
    - Version tracking for documentation changes
    - SSL expiration tracking for proactive renewal
*/

-- Create domains table
CREATE TABLE IF NOT EXISTS domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id uuid REFERENCES servers(id) ON DELETE CASCADE,
  domain_name text NOT NULL,
  domain_type text NOT NULL DEFAULT 'primary',
  is_active boolean DEFAULT true,
  ssl_enabled boolean DEFAULT false,
  ssl_expires_at timestamptz,
  dns_provider text,
  registrar text,
  registered_at timestamptz,
  expires_at timestamptz,
  notes text,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_domain_type CHECK (domain_type IN ('primary', 'subdomain', 'alias', 'redirect'))
);

-- Create infrastructure_docs table
CREATE TABLE IF NOT EXISTS infrastructure_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES institutions(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  doc_type text NOT NULL DEFAULT 'setup',
  content text NOT NULL,
  tags text[] DEFAULT '{}',
  related_server_id uuid REFERENCES servers(id) ON DELETE SET NULL,
  related_domain_id uuid REFERENCES domains(id) ON DELETE SET NULL,
  is_published boolean DEFAULT true,
  version integer DEFAULT 1,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  last_reviewed_at timestamptz,
  CONSTRAINT valid_doc_type CHECK (doc_type IN ('setup', 'troubleshooting', 'architecture', 'runbook', 'policy'))
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_domains_server ON domains(server_id);
CREATE INDEX IF NOT EXISTS idx_domains_active ON domains(is_active);
CREATE INDEX IF NOT EXISTS idx_domains_ssl_expires ON domains(ssl_expires_at);
CREATE INDEX IF NOT EXISTS idx_infrastructure_docs_institution ON infrastructure_docs(institution_id);
CREATE INDEX IF NOT EXISTS idx_infrastructure_docs_type ON infrastructure_docs(doc_type);
CREATE INDEX IF NOT EXISTS idx_infrastructure_docs_tags ON infrastructure_docs USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_infrastructure_docs_published ON infrastructure_docs(is_published);

-- Enable Row Level Security
ALTER TABLE domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE infrastructure_docs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for domains
CREATE POLICY "Users view domains for their institution servers"
  ON domains FOR SELECT
  TO authenticated
  USING (
    server_id IN (
      SELECT id FROM servers 
      WHERE institution_id = (
        SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1
      )
    )
  );

CREATE POLICY "Admins and operators insert domains"
  ON domains FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
    AND created_by = auth.uid()
  );

CREATE POLICY "Admins and operators update domains"
  ON domains FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
  )
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
  );

CREATE POLICY "Admins delete domains"
  ON domains FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
  );

-- RLS Policies for infrastructure_docs
CREATE POLICY "Users view published docs for their institution"
  ON infrastructure_docs FOR SELECT
  TO authenticated
  USING (
    institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
    AND (is_published = true OR created_by = auth.uid())
  );

CREATE POLICY "Admins and operators insert docs"
  ON infrastructure_docs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
    AND created_by = auth.uid()
  );

CREATE POLICY "Admins and operators update docs"
  ON infrastructure_docs FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  )
  WITH CHECK (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) IN ('admin', 'operator')
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Admins delete docs"
  ON infrastructure_docs FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM users WHERE id = auth.uid() LIMIT 1) = 'admin'
    AND institution_id = (SELECT institution_id FROM users WHERE id = auth.uid() LIMIT 1)
  );

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_domains_updated_at
  BEFORE UPDATE ON domains
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_infrastructure_docs_updated_at
  BEFORE UPDATE ON infrastructure_docs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();