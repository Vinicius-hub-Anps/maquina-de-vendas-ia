# Migrations — projeto SMF Hub (`zslcotadwrwbdsylpwjc`)

Migrations geradas pra suportar a arquitetura "Claude Bridge" (ponte VPS↔Sala do Chefe). Plano completo em `/root/.claude/plans/resumo-executivo-foram-cryptic-riddle.md`.

## Ordem de aplicação

| # | Arquivo | O que faz |
|---|---|---|
| 001 | `20260501_001_content_posts_metadata.sql` | Adiciona `metadata jsonb` em `content_posts` (resultado de postagem IG, flags de geração via Claude) |
| 002 | `20260501_002_traffic_creatives.sql` | Cria tabela `traffic_creatives` (board paralelo pra anúncios pagos) |
| 003 | `20260501_003_client_users_rbac.sql` | Cria `client_users` (RBAC admin/viewer) + função `get_user_client_role()` + backfill admins + RLS final em `traffic_creatives` |
| 004 | `20260501_004_claude_jobs.sql` | Cria tabela de auditoria `claude_jobs` |

## Como aplicar (via MCP)

Cada arquivo é uma migration `supabase-smf` independente. Aplicar **em ordem**:

```
mcp__supabase-smf__apply_migration  name=20260501_001_content_posts_metadata  query=<conteudo>
mcp__supabase-smf__apply_migration  name=20260501_002_traffic_creatives       query=<conteudo>
mcp__supabase-smf__apply_migration  name=20260501_003_client_users_rbac       query=<conteudo>
mcp__supabase-smf__apply_migration  name=20260501_004_claude_jobs             query=<conteudo>
```

## Dependências cruzadas

- 003 depende de `super_admins` existir (já existe em produção).
- 003 cria `get_user_client_role()` que 004 referencia em RLS.
- 002 inicialmente cria policy temporária `super_admin_full_access`; 003 substitui pelas finais (admin + viewer + super_admin).

## Rollback

Cada migration tem `IF NOT EXISTS` e `IF EXISTS` onde possível pra ser idempotente. Rollback manual:

```sql
-- 004
DROP TABLE IF EXISTS claude_jobs CASCADE;

-- 003
DROP POLICY IF EXISTS "client_admin_full_access" ON traffic_creatives;
DROP POLICY IF EXISTS "client_viewer_read_only" ON traffic_creatives;
DROP FUNCTION IF EXISTS get_user_client_role(uuid);
DROP TABLE IF EXISTS client_users CASCADE;

-- 002
DROP TABLE IF EXISTS traffic_creatives CASCADE;

-- 001
ALTER TABLE content_posts DROP COLUMN IF EXISTS metadata;
DROP INDEX IF EXISTS idx_content_posts_publish_status;
```

## Realtime (SMF Hub)

Após as migrations, habilitar Realtime publication em `content_posts` e `traffic_creatives`:

```sql
-- No SMF Hub (zslcotadwrwbdsylpwjc) — onde o frontend maquina-de-vendas-ia conecta
ALTER PUBLICATION supabase_realtime ADD TABLE content_posts;
ALTER PUBLICATION supabase_realtime ADD TABLE traffic_creatives;
```

> **Nota arquitetural**: diferente do `SMF/` (que conecta no Agent System), o `maquina-de-vendas-ia` conecta direto no SMF Hub. Por isso edge function `claude-bridge` mora aqui também (em `supabase/functions/claude-bridge/`), deployada via `mcp__supabase-smf__deploy_edge_function`.
