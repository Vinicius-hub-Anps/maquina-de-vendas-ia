-- Migration: adicionar coluna metadata jsonb em content_posts
-- Uso: guardar resultado da postagem Instagram (creation_id, permalink_ig, error)
--      e flags de geração via Claude (generated_by_claude, conversation_id, original_prompt)

ALTER TABLE content_posts ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;

COMMENT ON COLUMN content_posts.metadata IS
  'JSON livre. Campos comuns: publish_status (publishing|published|failed), permalink_ig, media_id, error, generated_by_claude (bool), conversation_id, original_prompt';

-- Index pra queries por publish_status
CREATE INDEX IF NOT EXISTS idx_content_posts_publish_status
  ON content_posts ((metadata->>'publish_status'))
  WHERE metadata->>'publish_status' IS NOT NULL;
