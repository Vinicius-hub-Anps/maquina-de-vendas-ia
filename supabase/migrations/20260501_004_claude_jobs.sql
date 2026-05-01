-- Migration: tabela de auditoria claude_jobs.
-- FastAPI no VPS escreve aqui via SERVICE_ROLE em cada job (start + finish).
-- Frontend pode ler pra mostrar histórico/debug.

CREATE TABLE IF NOT EXISTS claude_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES clients(id) ON DELETE SET NULL,
  scope text NOT NULL CHECK (scope IN ('criativos','trafego','trafego_creative')),
  action text NOT NULL,
  prompt_hash text,
  status text NOT NULL DEFAULT 'running'
    CHECK (status IN ('running','success','error','timeout')),
  error_message text,
  tokens_used int,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_claude_jobs_client_started
  ON claude_jobs (client_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_claude_jobs_status_running
  ON claude_jobs (status) WHERE status = 'running';

ALTER TABLE claude_jobs ENABLE ROW LEVEL SECURITY;

-- Admin do cliente vê seus jobs
CREATE POLICY "client_admin_sees_jobs" ON claude_jobs
  FOR SELECT
  USING (get_user_client_role(client_id) = 'admin');

-- Super admin vê tudo
CREATE POLICY "super_admin_sees_all_jobs" ON claude_jobs
  FOR ALL
  USING ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins))
  WITH CHECK ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins));

COMMENT ON TABLE claude_jobs IS
  'Auditoria de chamadas ao Claude Bridge. Todo job inicia em running e termina em success/error/timeout.';
