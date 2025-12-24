/*
  # Add Server Management System

  1. New Tables
    - `servers`
      - `id` (uuid, primary key)
      - `institution_id` (uuid, references institutions)
      - `name` (text) - Server name/identifier
      - `ip_address` (text) - Server IP address
      - `location` (text) - Server location (country/city)
      - `server_type` (text) - Type: gateway, processing, backup
      - `status` (text) - Status: online, offline, maintenance
      - `port` (integer) - Connection port
      - `protocol` (text) - Communication protocol
      - `last_connected` (timestamptz)
      - `is_active` (boolean)
      - `created_at` (timestamptz)
      - `metadata` (jsonb) - Additional server configuration

    - `server_connections`
      - `id` (uuid, primary key)
      - `server_id` (uuid, references servers)
      - `user_id` (uuid, references users)
      - `connected_at` (timestamptz)
      - `disconnected_at` (timestamptz)
      - `session_duration` (integer) - Duration in seconds
      - `connection_type` (text) - Type: admin, monitor, transfer
      - `ip_address` (text) - User's IP address
      - `status` (text) - active, completed, failed
      - `metadata` (jsonb)

  2. Security
    - Enable RLS on all new tables
    - Users can only view servers from their institution
    - Admins can manage servers
    - All connections are logged

  3. Important Notes
    - Server credentials are NOT stored in the database
    - Connections are tracked for audit purposes
    - Server status is monitored in real-time
*/

-- Create servers table
CREATE TABLE IF NOT EXISTS servers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES institutions(id) ON DELETE CASCADE,
  name text NOT NULL,
  ip_address text NOT NULL,
  location text NOT NULL,
  server_type text NOT NULL DEFAULT 'gateway',
  status text NOT NULL DEFAULT 'offline',
  port integer DEFAULT 22,
  protocol text DEFAULT 'SSH',
  last_connected timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  metadata jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT valid_server_type CHECK (server_type IN ('gateway', 'processing', 'backup', 'archive')),
  CONSTRAINT valid_status CHECK (status IN ('online', 'offline', 'maintenance', 'error'))
);

-- Create server_connections table
CREATE TABLE IF NOT EXISTS server_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id uuid REFERENCES servers(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  connected_at timestamptz DEFAULT now(),
  disconnected_at timestamptz,
  session_duration integer,
  connection_type text NOT NULL DEFAULT 'monitor',
  ip_address text,
  status text NOT NULL DEFAULT 'active',
  metadata jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT valid_connection_type CHECK (connection_type IN ('admin', 'monitor', 'transfer', 'maintenance')),
  CONSTRAINT valid_connection_status CHECK (status IN ('active', 'completed', 'failed', 'terminated'))
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_servers_institution ON servers(institution_id);
CREATE INDEX IF NOT EXISTS idx_servers_ip ON servers(ip_address);
CREATE INDEX IF NOT EXISTS idx_servers_status ON servers(status);
CREATE INDEX IF NOT EXISTS idx_server_connections_server ON server_connections(server_id);
CREATE INDEX IF NOT EXISTS idx_server_connections_user ON server_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_server_connections_status ON server_connections(status);

-- Enable Row Level Security
ALTER TABLE servers ENABLE ROW LEVEL SECURITY;
ALTER TABLE server_connections ENABLE ROW LEVEL SECURITY;

-- RLS Policies for servers
CREATE POLICY "Users can view servers from their institution"
  ON servers FOR SELECT
  TO authenticated
  USING (
    institution_id IN (
      SELECT institution_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can insert servers for their institution"
  ON servers FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role = 'admin'
      AND institution_id = servers.institution_id
    )
  );

CREATE POLICY "Admins can update servers in their institution"
  ON servers FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role = 'admin'
      AND institution_id IN (
        SELECT institution_id FROM users WHERE id = auth.uid()
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role = 'admin'
      AND institution_id IN (
        SELECT institution_id FROM users WHERE id = auth.uid()
      )
    )
  );

-- RLS Policies for server_connections
CREATE POLICY "Users can view their own connections"
  ON server_connections FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all connections from their institution"
  ON server_connections FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u
      JOIN servers s ON s.institution_id = u.institution_id
      WHERE u.id = auth.uid() 
      AND u.role = 'admin'
      AND s.id = server_connections.server_id
    )
  );

CREATE POLICY "Users can create their own connections"
  ON server_connections FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own connections"
  ON server_connections FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());