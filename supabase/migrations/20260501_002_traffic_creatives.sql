-- Migration: tabela traffic_creatives — board paralelo ao content_posts pra anúncios pagos.
-- Diferente de content_posts (orgânico), inclui briefing específico de tráfego e resultado Marketing API.

CREATE TABLE IF NOT EXISTS traffic_creatives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  title text,

  -- Status do board (paralelo ao Kanban)
  status text NOT NULL DEFAULT 'briefing'
    CHECK (status IN ('briefing','media','reviewing','launching','live','paused','failed')),

  -- Briefing de tráfego (campos do form preenchido pelo admin)
  target_audience text,
  product_differentials text,
  copy_rules text,
  objective text CHECK (objective IN ('LEAD','SALES','MESSAGES','AWARENESS','TRAFFIC')),
  daily_budget numeric(10,2),
  cta text,
  destination_url text,

  -- Mídia anexada (uploads ou geração via Claude)
  media_urls text[] DEFAULT '{}',
  media_type text CHECK (media_type IN ('image','video','carousel')),
  caption text,

  -- Resultado Marketing API (preenchido pela skill meta-ads-launch)
  -- Estrutura esperada: {campaign_id, adset_id, ad_id, creative_id, launched_at, error?}
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

  -- Auditoria
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_traffic_creatives_client_status
  ON traffic_creatives (client_id, status);

CREATE INDEX IF NOT EXISTS idx_traffic_creatives_created_at
  ON traffic_creatives (created_at DESC);

-- updated_at trigger
CREATE OR REPLACE FUNCTION traffic_creatives_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_traffic_creatives_updated_at ON traffic_creatives;
CREATE TRIGGER trg_traffic_creatives_updated_at
  BEFORE UPDATE ON traffic_creatives
  FOR EACH ROW EXECUTE FUNCTION traffic_creatives_set_updated_at();

-- RLS
ALTER TABLE traffic_creatives ENABLE ROW LEVEL SECURITY;

-- Policies definidas após client_users (precisam da função get_user_client_role).
-- Backfill aqui só permite super admin enquanto policies finais não chegam.
CREATE POLICY "super_admin_full_access" ON traffic_creatives
  FOR ALL
  USING ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins))
  WITH CHECK ((SELECT email FROM auth.users WHERE id = auth.uid()) IN (SELECT email FROM super_admins));

COMMENT ON TABLE traffic_creatives IS
  'Criativos de anúncios pagos. Workflow: briefing → media → reviewing → launching → live. metadata guarda IDs Meta após launch.';
