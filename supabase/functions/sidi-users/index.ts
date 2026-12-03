// Gestão de usuários do SIDI-E. A service_role fica só aqui, nunca no navegador.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
// Email não pode ser trocado pelo usuário sem confirmação; user_metadata pode, por isso não é usado
const OWNERS = ['italo.fontes@cgbengenharia.com.br', '12690@portal.cgbenergia.internal']
const ROLES = ['viewer', 'editor', 'admin']

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)

function json (data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    const { data: { user }, error: authError } = await admin.auth.getUser(token)
    if (authError || !user) return json({ error: 'Não autenticado' }, 401)
    if (!OWNERS.includes(user.email?.toLowerCase() ?? '')) return json({ error: 'Sem permissão' }, 403)

    const body = await req.json()

    if (body.action === 'list') {
      const { data, error } = await admin.auth.admin.listUsers({ page: Number(body.page) || 1, perPage: 1000 })
      if (error) throw error
      return json({ users: data.users })
    }

    if (body.action === 'create') {
      if (String(body.password ?? '').length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres' }, 400)
      const { error } = await admin.auth.admin.createUser({
        email: String(body.email ?? '').trim(),
        password: String(body.password),
        email_confirm: true,
        user_metadata: { nome: String(body.nome ?? '').trim(), matricula: String(body.matricula ?? '').trim() },
      })
      if (error) throw error
      return json({ ok: true })
    }

    const id = String(body.id ?? '')
    if (!id) return json({ error: 'Usuário obrigatório' }, 400)

    if (body.action === 'set_role') {
      if (!ROLES.includes(body.role)) return json({ error: 'Papel inválido' }, 400)
      const { error } = await admin.auth.admin.updateUserById(id, { app_metadata: { portal_role: body.role } })
      if (error) throw error
      return json({ ok: true })
    }

    if (body.action === 'reset_password') {
      if (String(body.password ?? '').length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres' }, 400)
      const { error } = await admin.auth.admin.updateUserById(id, { password: String(body.password) })
      if (error) throw error
      return json({ ok: true })
    }

    if (body.action === 'delete') {
      if (id === user.id) return json({ error: 'Você não pode remover a própria conta' }, 400)
      const { error } = await admin.auth.admin.deleteUser(id)
      if (error) throw error
      return json({ ok: true })
    }

    return json({ error: 'Ação inválida' }, 400)
  } catch (e) {
    return json({ error: (e as Error).message }, 500)
  }
})
