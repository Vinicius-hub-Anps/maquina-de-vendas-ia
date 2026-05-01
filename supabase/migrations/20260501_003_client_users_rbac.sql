-- Migration: RBAC — múltiplos usuários por cliente com roles (admin, viewer).
-- Hoje é 1:1 (clients.auth_user_id), passa a ser 1:N via client_users.
-- Backfill preserva acesso atual (cada auth_user_id vira admin).

CREATE TABLE IF NOT EXISTS client_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE (client_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_client_users_user ON client_users (user_id);
CREATE INDEX IF NOT EXISTS idx_client_users_client ON client_users (client_id);

-- Backfill: cada cliente com auth_user_id vira admin no novo schema.
INSERT INTO client_users (client_id, user_id, role)
SELECT c.id, c.auth_user_id, 'admin'
FROM clients c
WHERE c.auth_user_id IS NOT NULL
ON CONFLICT (client_id, user_id) DO NOTHING;

-- Helper: role do user atual em determinado client (NULL se não pertence)
CREATE OR REPLACE FUNCTION get_user_client_role(p_client_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM client_users
  WHERE client_id = p_client_id AND user_id = auth.uid()
  LIMIT 1;
$$;

COMMENT ON FUNCTION get_user_client_role(uuid) IS
  'Retorna admin/viewer do user atual no cliente, ou NULL se não tem acesso. SECURITY DEFINER pra contornar RLS no client_users.';

-- RLS em client_users
ALTER TABLE client_users ENABLE ROW LEVEL SECURITY;

-- User vê apenas seus próprios vínculos
CREATE POLICY "user_sees_own_memberships" ON client_users
  FOR SELECT USING (user_id = auth.uid());

-- Super admin vê tudo
CREATE POLICY "super_admin_sees_all_memberships" ON client_users
  FOR ALL
  USING ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins))
  WITH CHECK ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins));

-- Policies finais em traffic_creatives (agora que get_user_client_role existe)
DROP POLICY IF EXISTS "super_admin_full_access" ON traffic_creatives;

CREATE POLICY "client_admin_full_access" ON traffic_creatives
  FOR ALL
  USING (get_user_client_role(client_id) = 'admin')
  WITH CHECK (get_user_client_role(client_id) = 'admin');

CREATE POLICY "client_viewer_read_only" ON traffic_creatives
  FOR SELECT
  USING (get_user_client_role(client_id) IN ('admin','viewer'));

CREATE POLICY "super_admin_full_access" ON traffic_creatives
  FOR ALL
  USING ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins))
  WITH CHECK ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins));
