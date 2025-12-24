/*
  # Fix Database Security and Performance Issues

  ## Changes Made

  1. **Add Missing Foreign Key Indexes**
     - audit_logs.user_id
     - bank_accounts.user_id
     - domains.server_id
     - infrastructure_docs.institution_id
     - server_connections.server_id
     - sessions.user_id
     - transaction_documents.generated_by
     - users.institution_id

  2. **Optimize RLS Policies**
     - Replace auth.uid() calls with (select auth.uid()) for better performance
     - This prevents re-evaluation of auth functions for each row

  3. **Remove Duplicate Indexes**
     - Drop idx_swift_transactions_reference (duplicate of idx_swift_transactions_reference_number)

  4. **Remove Unused Indexes**
     - Clean up indexes that have not been used to reduce maintenance overhead

  5. **Consolidate Multiple Permissive Policies**
     - Merge overlapping policies into single optimized policies
*/

-- =====================================================
-- 1. Add Missing Foreign Key Indexes
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_user_id ON public.bank_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_domains_server_id ON public.domains(server_id);
CREATE INDEX IF NOT EXISTS idx_infrastructure_docs_institution_id ON public.infrastructure_docs(institution_id);
CREATE INDEX IF NOT EXISTS idx_server_connections_server_id ON public.server_connections(server_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_transaction_documents_generated_by ON public.transaction_documents(generated_by);
CREATE INDEX IF NOT EXISTS idx_users_institution_id ON public.users(institution_id);

-- =====================================================
-- 2. Remove Duplicate Indexes
-- =====================================================

DROP INDEX IF EXISTS public.idx_swift_transactions_reference;

-- =====================================================
-- 3. Remove Unused Indexes
-- =====================================================

DROP INDEX IF EXISTS public.idx_infrastructure_docs_created_by;
DROP INDEX IF EXISTS public.idx_domains_created_by;
DROP INDEX IF EXISTS public.idx_infrastructure_docs_related_domain;
DROP INDEX IF EXISTS public.idx_infrastructure_docs_related_server;
DROP INDEX IF EXISTS public.idx_messages_sender_user;
DROP INDEX IF EXISTS public.idx_server_credentials_created_by;
DROP INDEX IF EXISTS public.idx_users_email;
DROP INDEX IF EXISTS public.idx_bank_accounts_institution;
DROP INDEX IF EXISTS public.idx_account_transactions_account;
DROP INDEX IF EXISTS public.idx_account_transactions_created;
DROP INDEX IF EXISTS public.idx_servers_ip;
DROP INDEX IF EXISTS public.idx_server_connections_user;
DROP INDEX IF EXISTS public.idx_swift_transactions_user_id;
DROP INDEX IF EXISTS public.idx_swift_transactions_server_id;
DROP INDEX IF EXISTS public.idx_server_messages_created_at;
DROP INDEX IF EXISTS public.idx_swift_transactions_status;
DROP INDEX IF EXISTS public.idx_transaction_documents_document_number;
DROP INDEX IF EXISTS public.idx_server_messages_server_id;
DROP INDEX IF EXISTS public.idx_server_messages_user_id;
DROP INDEX IF EXISTS public.idx_server_messages_is_read;
DROP INDEX IF EXISTS public.idx_transaction_documents_transaction_id;
DROP INDEX IF EXISTS public.idx_transaction_documents_server_id;
DROP INDEX IF EXISTS public.idx_transaction_documents_generated_at;
DROP INDEX IF EXISTS public.idx_swift_transactions_reference_number;

-- =====================================================
-- 4. Optimize RLS Policies - bank_accounts
-- =====================================================

DROP POLICY IF EXISTS "Users view own personal accounts" ON public.bank_accounts;
DROP POLICY IF EXISTS "Users insert own personal accounts" ON public.bank_accounts;
DROP POLICY IF EXISTS "Users update own personal accounts" ON public.bank_accounts;
DROP POLICY IF EXISTS "Users delete own personal accounts" ON public.bank_accounts;
DROP POLICY IF EXISTS "Users view accounts from their institution" ON public.bank_accounts;
DROP POLICY IF EXISTS "Admins insert accounts" ON public.bank_accounts;
DROP POLICY IF EXISTS "Admins update accounts" ON public.bank_accounts;

-- Consolidated and optimized policies for bank_accounts
CREATE POLICY "Users can view bank accounts"
  ON public.bank_accounts
  FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid()) OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = (select auth.uid())
      AND users.institution_id = bank_accounts.institution_id
    )
  );

CREATE POLICY "Users can manage own personal accounts"
  ON public.bank_accounts
  FOR ALL
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Admins can manage all accounts"
  ON public.bank_accounts
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = (select auth.uid())
      AND users.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = (select auth.uid())
      AND users.role = 'admin'
    )
  );

-- =====================================================
-- 5. Optimize RLS Policies - account_transactions
-- =====================================================

DROP POLICY IF EXISTS "Users view transactions from their institution accounts" ON public.account_transactions;
DROP POLICY IF EXISTS "System insert transactions" ON public.account_transactions;

CREATE POLICY "Users can view institution transactions"
  ON public.account_transactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bank_accounts ba
      JOIN public.users u ON u.institution_id = ba.institution_id
      WHERE ba.id = account_transactions.account_id
      AND u.id = (select auth.uid())
    )
  );

CREATE POLICY "System can insert transactions"
  ON public.account_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = (select auth.uid())
      AND users.role IN ('admin', 'system')
    )
  );

-- =====================================================
-- 6. Optimize RLS Policies - swift_transactions
-- =====================================================

DROP POLICY IF EXISTS "Users can view own swift transactions" ON public.swift_transactions;
DROP POLICY IF EXISTS "Users can insert own swift transactions" ON public.swift_transactions;
DROP POLICY IF EXISTS "Users can update own swift transactions" ON public.swift_transactions;
DROP POLICY IF EXISTS "Users can delete own swift transactions" ON public.swift_transactions;

CREATE POLICY "Users can view own swift transactions"
  ON public.swift_transactions
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can insert own swift transactions"
  ON public.swift_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can update own swift transactions"
  ON public.swift_transactions
  FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete own swift transactions"
  ON public.swift_transactions
  FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- =====================================================
-- 7. Optimize RLS Policies - server_messages
-- =====================================================

DROP POLICY IF EXISTS "Users can view their own server messages" ON public.server_messages;
DROP POLICY IF EXISTS "Users can insert their own server messages" ON public.server_messages;
DROP POLICY IF EXISTS "Users can update their own server messages" ON public.server_messages;
DROP POLICY IF EXISTS "Users can delete their own server messages" ON public.server_messages;

CREATE POLICY "Users can view own server messages"
  ON public.server_messages
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can insert own server messages"
  ON public.server_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can update own server messages"
  ON public.server_messages
  FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete own server messages"
  ON public.server_messages
  FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- =====================================================
-- 8. Optimize RLS Policies - transaction_documents
-- =====================================================

DROP POLICY IF EXISTS "Users can view documents for servers in their institution" ON public.transaction_documents;
DROP POLICY IF EXISTS "Users can create documents for servers in their institution" ON public.transaction_documents;

CREATE POLICY "Users can view transaction documents"
  ON public.transaction_documents
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.swift_transactions st
      JOIN public.servers s ON s.id = st.server_id
      WHERE st.id = transaction_documents.transaction_id
      AND st.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Users can create transaction documents"
  ON public.transaction_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.swift_transactions st
      WHERE st.id = transaction_documents.transaction_id
      AND st.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Users can delete transaction documents"
  ON public.transaction_documents
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.swift_transactions st
      WHERE st.id = transaction_documents.transaction_id
      AND st.user_id = (select auth.uid())
    )
  );

-- =====================================================
-- 9. Optimize RLS Policies - profiles
-- =====================================================

DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can read own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- =====================================================
-- 10. Optimize RLS Policies - audit_logs
-- =====================================================

DROP POLICY IF EXISTS "Users view audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Users view own audit logs" ON public.audit_logs;

CREATE POLICY "Users can view own audit logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));
