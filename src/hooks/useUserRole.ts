import { useAuth } from '@/contexts/AuthContext'

export type UserRole = 'super_admin' | 'admin' | 'viewer' | null

/**
 * Deriva role do AuthContext (que ja faz JOIN client_users no loadFullProfile).
 * NUNCA chama supabase.auth.* aqui — manteria a regra de hidratacao unica
 * (ver CLAUDE.md secao "Supabase Auth — regra de hidratacao unica").
 *
 * - super_admin: acesso global (visualiza-como cliente etc)
 * - admin: criador/operador dentro de um cliente (chat, lancar anuncio, gerar criativo)
 * - viewer: apenas leitura (dashboards, relatorios estaticos)
 * - null: usuario sem vinculo ou ainda carregando
 */
export function useUserRole(): UserRole {
  const { isSuperAdmin, clientProfile, loading } = useAuth()
  if (loading) return null
  if (isSuperAdmin) return 'super_admin'
  return clientProfile?.role ?? null
}

export function useIsAdminOrSuper(): boolean {
  const role = useUserRole()
  return role === 'admin' || role === 'super_admin'
}
