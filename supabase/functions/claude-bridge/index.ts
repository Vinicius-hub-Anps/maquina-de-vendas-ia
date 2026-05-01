// claude-bridge — Edge Function (SMF Hub)
//
// Gateway autenticado entre o frontend (Vercel) e o servico FastAPI no VPS.
// - Valida JWT do Supabase Auth
// - Resolve client_id + role via client_users
// - Rejeita 403 quando role != 'admin' em scopes que exigem (chat, post_creative, generate_creative, launch_ad)
// - Monta briefing.md por scope (criativos vs trafego)
// - Assina HMAC + chama FastAPI via Tailscale Funnel URL
// - Pipe SSE de volta pro browser quando action=chat_message
//
// Action-based body:
//   { action: 'post_creative'|'generate_creative'|'launch_ad'|'chat_message',
//     scope: 'criativos'|'trafego'|'trafego_creative',
//     client_id?: uuid,         // opcional pra cliente; obrigatorio pra super admin
//     payload?: any,            // dados especificos da action
//     message?: string,         // pra chat_message
//     session_id?: string       // pra resume de chat
//   }

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.78.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const BRIDGE_URL = Deno.env.get('BRIDGE_URL') ?? '';            // ex: https://claude-bridge.<tailnet>.ts.net
const BRIDGE_API_KEY = Deno.env.get('BRIDGE_API_KEY') ?? '';
const BRIDGE_HMAC_SECRET = Deno.env.get('BRIDGE_HMAC_SECRET') ?? '';

const VALID_ACTIONS = new Set(['post_creative', 'generate_creative', 'launch_ad', 'chat_message']);
const VALID_SCOPES = new Set(['criativos', 'trafego', 'trafego_creative']);
const ADMIN_ONLY_ACTIONS = new Set(['post_creative', 'generate_creative', 'launch_ad', 'chat_message']);

function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

async function hmacSign(timestamp: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(BRIDGE_HMAC_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${timestamp}.${body}`));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function buildBriefingCriativos(admin: any, clientId: string): Promise<string> {
  const { data: client } = await admin.from('clients')
    .select('id, business_name, business_niche, business_context, average_ticket, monthly_revenue_goal, dashboard_config, meta_instagram_account_id')
    .eq('id', clientId).single();
  if (!client) return '';

  const onb = client.dashboard_config?.social_onboarding ?? {};
  const { data: products } = await admin.from('products')
    .select('name, description, price').eq('client_id', clientId).limit(5);

  return [
    `# Briefing do cliente — ${client.business_name}`,
    ``,
    `**Nicho**: ${client.business_niche || 'nao informado'}`,
    `**Contexto**: ${client.business_context || 'nao informado'}`,
    `**Ticket medio**: R$ ${client.average_ticket || 'nao informado'}`,
    `**Instagram do cliente (post identity)**: ${client.meta_instagram_account_id || 'nao configurado'}`,
    ``,
    `## Identidade visual`,
    `- Logo: ${onb.logoUrl || 'nao enviado'}`,
    `- Cores da marca: ${(onb.brandColors || []).join(', ') || 'nao definidas'}`,
    `- Tom de voz: ${onb.voiceTone || 'nao definido'}`,
    `- Modo autoridade: ${onb.authorityMode ? 'sim' : 'nao'}`,
    ``,
    `## Negocio`,
    `- Tipo: ${onb.businessType || ''}`,
    `- Descricao: ${onb.businessDescription || ''}`,
    `- O que vende: ${onb.whatYouSell || ''}`,
    `- Publico-alvo: ${(onb.targetAudience || []).join(', ')}`,
    `- Frequencia desejada: ${onb.postFrequency || ''}`,
    ``,
    `## Fotos de referencia`,
    ...(onb.photoUrls || []).slice(0, 10).map((u: string, i: number) => `${i + 1}. ${u}`),
    ``,
    `## Produtos cadastrados (top 5)`,
    ...(products || []).map((p: any) => `- **${p.name}** (R$ ${p.price ?? 'sob consulta'}): ${p.description || ''}`),
    ``,
    `## Diretrizes de geracao`,
    `- Sempre em portugues do Brasil com acentuacao completa`,
    `- Respeitar tom de voz e identidade visual acima`,
    `- Caption em ate 2200 chars; hashtags relevantes ao nicho`,
    `- Quando publicar, usar a skill postar-instagram com o instagram_id ${client.meta_instagram_account_id}`,
  ].join('\n');
}

async function buildBriefingTrafego(admin: any, clientId: string): Promise<string> {
  const { data: client } = await admin.from('clients')
    .select('id, business_name, business_niche, average_ticket, meta_ads_account_id, meta_instagram_account_id, meta_campaign_focuses')
    .eq('id', clientId).single();
  if (!client) return '';

  return [
    `# Briefing de trafego — ${client.business_name}`,
    ``,
    `- client_id: ${client.id}`,
    `- meta_ads_account_id: ${client.meta_ads_account_id || 'nao configurado'}`,
    `- meta_instagram_account_id (post identity): ${client.meta_instagram_account_id || 'nao configurado'}`,
    `- focos de campanha: ${(client.meta_campaign_focuses || []).join(', ') || 'nao definido'}`,
    `- ticket medio: R$ ${client.average_ticket || 'nao informado'}`,
    `- nicho: ${client.business_niche || ''}`,
    ``,
    `## Como consultar dados`,
    `Use a tool mcp__supabase-smf__execute_sql para queries em:`,
    `- campaigns (rows diarios; agregar por campaign_id quando precisar de totais)`,
    `- creatives_performance`,
    `- chats (etapa_fu pra funil)`,
    ``,
    `Para metricas Meta em tempo real (custo extra), pode usar WebFetch em https://graph.facebook.com/v21.0/`,
    `com header Authorization: Bearer $META_ACCESS_TOKEN.`,
    ``,
    `## Restricoes`,
    `Voce esta em modo READ-ONLY. Nao crie/altere/pause campanhas. Tools disponiveis:`,
    `Read, Grep, Glob, WebFetch, mcp__supabase-smf__execute_sql, mcp__supabase-smf__list_tables.`,
  ].join('\n');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (!BRIDGE_URL || !BRIDGE_API_KEY || !BRIDGE_HMAC_SECRET) {
    return jsonError(500, 'Bridge nao configurada (BRIDGE_URL/BRIDGE_API_KEY/BRIDGE_HMAC_SECRET ausentes)');
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    );
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) return jsonError(401, 'Nao autenticado');

    const body = await req.json().catch(() => ({}));
    const action = body.action as string;
    const scope = body.scope as string;
    if (!VALID_ACTIONS.has(action)) return jsonError(400, `action invalida: ${action}`);
    if (!VALID_SCOPES.has(scope)) return jsonError(400, `scope invalido: ${scope}`);

    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Resolve client_id: super admin pode passar selectedClientId; cliente busca via client_users.
    // super_admins matcha por email (nao por auth_user_id) — padrao em AuthContext.tsx:112.
    const { data: superAdmin } = await admin.from('super_admins')
      .select('id').eq('email', user.email ?? '').maybeSingle();
    const isSuperAdmin = !!superAdmin;

    let clientId = body.client_id as string | undefined;
    let role: 'admin' | 'viewer' | null = null;

    if (isSuperAdmin) {
      if (!clientId) return jsonError(400, 'super admin precisa enviar client_id');
      role = 'admin';
    } else {
      // busca primeiro vinculo do user (no MVP cada user pertence a 1 cliente)
      const { data: membership } = await admin.from('client_users')
        .select('client_id, role').eq('user_id', user.id).limit(1).maybeSingle();
      if (!membership) return jsonError(403, 'Usuario nao vinculado a nenhum cliente');
      if (clientId && clientId !== membership.client_id) {
        return jsonError(403, 'client_id divergente do vinculo');
      }
      clientId = membership.client_id;
      role = membership.role as 'admin' | 'viewer';
    }

    // Rejeita actions admin-only se role != admin
    if (ADMIN_ONLY_ACTIONS.has(action) && role !== 'admin') {
      return jsonError(403, `Acao ${action} requer role admin`);
    }

    // Monta briefing por scope
    let briefingMd = '';
    if (scope === 'criativos' || scope === 'trafego_creative') {
      briefingMd = await buildBriefingCriativos(admin, clientId!);
    } else if (scope === 'trafego') {
      briefingMd = await buildBriefingTrafego(admin, clientId!);
    }

    // Para action=chat_message → SSE pipe
    if (action === 'chat_message') {
      const message = String(body.message || '').slice(0, 8000);
      if (!message) return jsonError(400, 'message obrigatorio');
      const upstream = await callBridge('chat-stream', {
        client_id: clientId, scope, message,
        session_id: body.session_id ?? null,
        briefing_md: briefingMd,
      }, /* expectStream */ true);
      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // Para actions one-shot (post_creative, generate_creative, launch_ad)
    const upstream = await callBridge('jobs', {
      client_id: clientId, scope, action,
      payload: body.payload ?? {},
      briefing_md: briefingMd,
    }, false);
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('[claude-bridge] erro nao tratado:', e);
    return jsonError(500, `Erro interno: ${(e as Error).message}`);
  }
});

async function callBridge(path: string, payload: object, _expectStream: boolean): Promise<Response> {
  const ts = Math.floor(Date.now() / 1000).toString();
  const bodyStr = JSON.stringify(payload);
  const sig = await hmacSign(ts, bodyStr);
  return await fetch(`${BRIDGE_URL.replace(/\/$/, '')}/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': BRIDGE_API_KEY,
      'X-Bridge-Timestamp': ts,
      'X-Bridge-Signature': sig,
    },
    body: bodyStr,
  });
}
