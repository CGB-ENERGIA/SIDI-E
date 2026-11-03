<template>
  <q-page class="dash-page">

    <!-- Header -->
    <div class="dash-header">
      <div>
        <div class="dash-title">Dashboard</div>
        <div class="dash-date">{{ dateLabel }}</div>
      </div>
      <q-btn flat round icon="refresh" color="grey-5" size="sm" @click="load" :loading="loading" />
    </div>

    <!-- Alerta de solicitações pendentes -->
    <div v-if="pendingRequests.length" class="alert-banner q-mb-lg">
      <div class="alert-left">
        <span class="alert-dot" />
        <q-icon name="pending_actions" size="18px" />
        <span><strong>{{ pendingRequests.length }}</strong> solicitação{{ pendingRequests.length > 1 ? 'ões' : '' }} de equipe aguardando aprovação</span>
      </div>
      <q-btn flat dense no-caps label="Ver solicitações →" color="orange" size="sm" to="/solicitacoes" />
    </div>

    <!-- KPI cards -->
    <div class="kpi-grid q-mb-xl">
      <div class="kpi-card" v-for="k in kpis" :key="k.label" :style="`--accent: ${k.color}`">
        <div class="kpi-top">
          <span class="kpi-label">{{ k.label }}</span>
          <div class="kpi-icon-wrap"><q-icon :name="k.icon" size="18px" /></div>
        </div>
        <div class="kpi-value">{{ k.value }}</div>
        <div class="kpi-sub">{{ k.sub }}</div>
        <div class="kpi-bar" />
      </div>
    </div>

    <!-- Conteúdo principal -->
    <div class="main-grid">

      <!-- Tabela de evidências recentes -->
      <div class="card-block span-2">
        <div class="block-header">
          <span class="block-title">Evidências Recentes</span>
          <q-btn flat dense no-caps label="Ver todas →" color="primary" size="sm" to="/evidencias" />
        </div>

        <div v-if="loading" class="flex flex-center q-py-xl">
          <q-spinner-dots color="primary" size="32px" />
        </div>

        <div v-else-if="!recentEvidences.length" class="empty-state">
          <q-icon name="photo_library" size="40px" class="empty-icon" />
          <div>Nenhuma evidência registrada hoje</div>
        </div>

        <div v-else class="ev-table-wrap">
        <table class="ev-table">
          <thead>
            <tr>
              <th class="center">Equipe</th>
              <th class="center">Atividade</th>
              <th class="center">Fotos</th>
              <th class="center">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ev in recentEvidences" :key="ev.id">
              <td class="center">
                <div class="team-cell">
                  <span class="team-dot">{{ (ev.teams?.prefixo || '?').charAt(0) }}</span>
                  {{ ev.teams?.prefixo || '-' }}
                </div>
              </td>
              <td class="center muted">{{ ev.activity_name || '-' }}</td>
              <td class="center">{{ ev.evidence_photos?.length || 0 }}</td>
              <td class="center">
                <span class="status-pill" :class="ev.sync_status === 'synced' ? 'synced' : 'pending'">
                  {{ ev.sync_status === 'synced' ? 'Sincronizado' : 'Pendente' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        </div>
      </div>

      <!-- Equipes ativas -->
      <div class="card-block">
        <div class="block-header">
          <span class="block-title">Equipes Cadastradas</span>
          <q-btn flat dense no-caps label="Gerenciar →" color="primary" size="sm" to="/equipes" />
        </div>

        <div v-if="!activeTeams.length" class="empty-state">
          <q-icon name="groups" size="40px" class="empty-icon" />
          <div>Nenhuma equipe cadastrada</div>
        </div>

        <div v-else class="team-list-wrap">
        <div class="team-list">
          <div v-for="team in activeTeams" :key="team.id" class="team-row">
            <div class="team-avatar" :style="`background: ${strColor(team.prefixo)}`">
              {{ team.prefixo?.charAt(0) }}
            </div>
            <div class="team-info">
              <div class="team-name">{{ team.prefixo }}</div>
              <div class="team-sub muted">{{ team.nome }}</div>
            </div>
            <div class="team-badge">{{ team.servicos_hoje || 0 }} svc</div>
          </div>
        </div>
        </div>
      </div>

    </div>

    <!-- Turnos Ativos (superadmin only) -->
    <div v-if="authStore.isSuperAdmin" class="card-block span-full q-mt-md">
      <div class="block-header">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="block-title">Turnos Ativos</span>
          <span class="turns-badge">{{ activeSessions.length }} colaborador{{ activeSessions.length !== 1 ? 'es' : '' }}</span>
        </div>
        <q-btn flat dense no-caps icon="refresh" label="Atualizar" size="sm" color="grey-5"
          :loading="loadingSessions" @click="fetchActiveSessions" />
      </div>

      <div v-if="loadingSessions" class="flex flex-center q-py-lg">
        <q-spinner-dots color="primary" size="28px" />
      </div>

      <div v-else-if="!activeSessions.length" class="empty-state" style="padding:20px 0">
        <q-icon name="schedule" size="36px" class="empty-icon" />
        <div>Nenhum turno ativo no momento</div>
      </div>

      <div v-else class="turns-grid">
        <div v-for="group in activeSessionsGrouped" :key="group.prefixo" class="turn-group">
          <div class="turn-group-header">
            <div class="turn-prefix">{{ group.prefixo }}</div>
            <div class="turn-data">{{ group.data }}</div>
            <q-btn flat dense no-caps icon="cancel" label="Encerrar turno" size="xs" color="negative"
              :loading="closingTeam === group.prefixo"
              @click="closeTeamTurn(group)" />
          </div>
          <div class="turn-members">
            <div v-for="s in group.members" :key="s.id" class="turn-member">
              <div class="member-avatar">{{ s.colaborador.charAt(0) }}</div>
              <span class="member-name">{{ s.colaborador }}</span>
              <q-btn flat round dense size="xs" icon="close" color="negative"
                style="opacity:.7;margin-left:auto"
                :loading="removingId === s.id"
                @click="removeSession(s)" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Dialog de aprovação -->
    <q-dialog v-model="approveDialog" persistent>
      <q-card style="min-width: 360px; border-radius: 16px;">
        <q-card-section>
          <div class="text-h6">Aprovar Equipe</div>
          <div class="text-caption text-grey-6">Prefixo: <strong>{{ selectedRequest?.prefixo }}</strong></div>
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <q-input v-model="newTeam.nome" label="Nome da equipe *" outlined dense autofocus :rules="[v => !!v || 'Obrigatório']" />
          <q-input v-model="newTeam.descricao" label="Descrição (opcional)" outlined dense type="textarea" rows="2" />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancelar" color="grey" v-close-popup />
          <q-btn unelevated rounded label="Criar Equipe" color="positive" :loading="approvingId !== null" :disable="!newTeam.nome" @click="approveRequest" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useTeamsStore } from 'src/stores/teams'
import { useEvidenceStore } from 'src/stores/evidence'
import { useAuthStore } from 'src/stores/auth'
import { supabase } from 'src/services/supabase'
import { hojeBrasilia, inicioDiaBrasilia } from 'src/services/dateBR'
import { useQuasar } from 'quasar'

const teamsStore = useTeamsStore()
const evidenceStore = useEvidenceStore()
const authStore = useAuthStore()
const $q = useQuasar()

const loading = ref(false)
const recentEvidences = ref([])
const pendingRequests = ref([])
const pendentesValidacao = ref(0)
const approveDialog = ref(false)
const selectedRequest = ref(null)
const approvingId = ref(null)
const newTeam = ref({ nome: '', descricao: '' })

// Turnos ativos
const activeSessions = ref([])
const loadingSessions = ref(false)
const removingId = ref(null)
const closingTeam = ref(null)

const today = hojeBrasilia()
const dateLabel = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })

onMounted(load)

async function load () {
  loading.value = true
  const tasks = [teamsStore.fetchTeams(), fetchPendingRequests(), fetchPendentesValidacao()]
  if (authStore.isSuperAdmin) tasks.push(fetchActiveSessions())
  await Promise.all(tasks)
  try { recentEvidences.value = await evidenceStore.fetchEvidences({ date: inicioDiaBrasilia(today) }) }
  catch { recentEvidences.value = [] }
  finally { loading.value = false }
}

async function fetchActiveSessions () {
  loadingSessions.value = true
  try {
    const PAGE = 1000
    const all = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('active_sessions')
        .select('id, team_id, prefixo, colaborador, data')
        .order('prefixo').order('id')
        .range(from, from + PAGE - 1)
      if (error) throw error
      all.push(...(data || []))
      if (!data || data.length < PAGE) break
    }
    activeSessions.value = all
  } catch { activeSessions.value = [] }
  finally { loadingSessions.value = false }
}

const activeSessionsGrouped = computed(() => {
  const map = {}
  for (const s of activeSessions.value) {
    if (!map[s.prefixo]) map[s.prefixo] = { prefixo: s.prefixo, team_id: s.team_id, data: s.data, members: [] }
    map[s.prefixo].members.push(s)
  }
  return Object.values(map)
})

async function removeSession (session) {
  removingId.value = session.id
  try {
    const { error } = await supabase.from('active_sessions').delete().eq('id', session.id)
    if (error) throw error
    activeSessions.value = activeSessions.value.filter(s => s.id !== session.id)
    $q.notify({ type: 'positive', message: `${session.colaborador} removido do turno.` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao remover: ' + e.message })
  } finally { removingId.value = null }
}

async function closeTeamTurn (group) {
  closingTeam.value = group.prefixo
  try {
    const { error } = await supabase.from('active_sessions').delete().eq('team_id', group.team_id)
    if (error) throw error
    activeSessions.value = activeSessions.value.filter(s => s.team_id !== group.team_id)
    $q.notify({ type: 'positive', message: `Turno da equipe ${group.prefixo} encerrado.` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao encerrar turno: ' + e.message })
  } finally { closingTeam.value = null }
}

async function fetchPendentesValidacao () {
  try {
    const { count } = await supabase
      .from('services')
      .select('id', { count: 'exact', head: true })
      .or('validation_status.is.null,validation_status.eq.pendente')
    pendentesValidacao.value = count || 0
  } catch { pendentesValidacao.value = 0 }
}

async function fetchPendingRequests () {
  try {
    const { data } = await supabase.from('team_requests').select('*').eq('status', 'pending').order('requested_at')
    pendingRequests.value = data || []
  } catch { pendingRequests.value = [] }
}

async function approveRequest () {
  if (!newTeam.value.nome || !selectedRequest.value) return
  approvingId.value = selectedRequest.value.id
  try {
    const { error: te } = await supabase.from('teams').insert({ prefixo: selectedRequest.value.prefixo, nome: newTeam.value.nome, descricao: newTeam.value.descricao || null })
    if (te) throw te
    await supabase.from('team_requests').update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: 'italo.fontes@cgbengenharia.com.br' }).eq('id', selectedRequest.value.id)
    approveDialog.value = false
    pendingRequests.value = pendingRequests.value.filter(r => r.id !== selectedRequest.value.id)
    await teamsStore.fetchTeams()
    $q.notify({ type: 'positive', message: `Equipe ${selectedRequest.value.prefixo} aprovada!` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro: ' + e.message })
  } finally { approvingId.value = null }
}

const kpis = computed(() => [
  { label: 'Equipes', value: teamsStore.teams.length, icon: 'groups', color: '#3b82f6', sub: 'cadastradas' },
  { label: 'Serviços Hoje', value: recentEvidences.value.length, icon: 'task_alt', color: '#22c55e', sub: 'registrados hoje' },
  { label: 'Fotos Hoje', value: recentEvidences.value.reduce((s, e) => s + (e.evidence_photos?.length || 0), 0), icon: 'photo_camera', color: '#a855f7', sub: 'evidências coletadas' },
  { label: 'Pend. Validação', value: pendentesValidacao.value, icon: 'pending_actions', color: '#f59e0b', sub: 'aguardando revisão' },
])

const activeTeams = computed(() => teamsStore.teams.slice(0, 8))

function strColor (str = '') {
  const colors = ['#3b82f6','#22c55e','#a855f7','#f59e0b','#ef4444','#06b6d4','#ec4899','#84cc16']
  let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % colors.length
  return colors[h]
}
</script>

<style scoped>
/* ── Page ───────────────────────────────────────────────── */
.dash-page {
  padding: 32px 36px;
  max-width: 1400px;
  margin: 0 auto;
  background: var(--background);
  min-height: 100vh;
  font-family: 'Manrope', sans-serif;
}

/* ── Header ─────────────────────────────────────────────── */
.dash-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 28px;
}
.dash-title {
  font-family: 'Sora', sans-serif;
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--fg);
}
.dash-date {
  font-size: 0.8rem;
  color: var(--muted-fg);
  margin-top: 3px;
  text-transform: capitalize;
}

/* ── Alert banner ───────────────────────────────────────── */
.alert-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: color-mix(in oklab, oklch(0.769 0.188 70.08) 8%, transparent);
  border: 1px solid color-mix(in oklab, oklch(0.769 0.188 70.08) 22%, transparent);
  border-radius: 10px;
  padding: 10px 18px;
  font-size: 0.85rem;
  color: oklch(0.828 0.189 84.429);
}
.alert-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.alert-dot {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: var(--primary);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--primary) 25%, transparent);
  flex-shrink: 0;
}

/* ── KPI Grid ───────────────────────────────────────────── */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.kpi-card {
  background: var(--card);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent, #e8651e);
  border-radius: 10px;
  padding: 13px 16px 12px;
  position: relative;
  transition: border-color 0.18s, box-shadow 0.18s;
}
.kpi-card:hover {
  border-color: color-mix(in oklab, var(--primary) 50%, var(--border));
  box-shadow: 0 4px 20px color-mix(in oklab, var(--primary) 10%, transparent);
}

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.kpi-label {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--muted-fg);
}
.kpi-icon-wrap {
  width: 26px; height: 26px;
  border-radius: 7px;
  background: color-mix(in oklab, var(--accent, #e8651e) 14%, transparent);
  border: 1px solid color-mix(in oklab, var(--accent, #e8651e) 22%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent, #e8651e);
}
.kpi-value {
  font-family: 'Sora', sans-serif;
  font-size: 1.85rem;
  font-weight: 700;
  letter-spacing: -0.04em;
  color: var(--fg);
  line-height: 1;
  margin-bottom: 4px;
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  font-size: 0.7rem;
  color: var(--muted-fg);
}
.kpi-bar { display: none; }

/* ── Main grid ──────────────────────────────────────────── */
.main-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 14px;
}
.span-2 { grid-column: span 2; }
.span-full { grid-column: 1 / -1; }

/* ── Turnos Ativos ──────────────────────────────────────── */
.turns-badge {
  background: rgba(249,115,22,.12); color: #fb923c;
  border: 1px solid rgba(249,115,22,.25);
  border-radius: 20px; padding: 2px 10px;
  font-size: 0.72rem; font-weight: 700;
}
.turns-grid {
  display: flex; flex-wrap: wrap; gap: 12px;
}
.turn-group {
  background: var(--background); border: 1px solid var(--border);
  border-radius: 12px; padding: 14px 16px; min-width: 220px; flex: 1;
}
.turn-group-header {
  display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
}
.turn-prefix {
  background: var(--primary); color: #fff;
  font-size: 0.72rem; font-weight: 700;
  padding: 2px 8px; border-radius: 6px; letter-spacing: .02em;
}
.turn-data {
  font-size: 0.72rem; color: var(--muted-fg); flex: 1;
}
.turn-members { display: flex; flex-direction: column; gap: 6px; }
.turn-member {
  display: flex; align-items: center; gap: 8px;
  background: var(--card); border: 1px solid var(--border);
  border-radius: 8px; padding: 6px 10px;
}
.member-avatar {
  width: 24px; height: 24px; border-radius: 50%;
  background: var(--primary); color: #fff;
  font-size: 0.72rem; font-weight: 700;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.member-name { font-size: 0.8rem; font-weight: 500; flex: 1; }

.card-block {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 22px 24px;
}
.block-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.block-title {
  font-family: 'Sora', sans-serif;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--fg);
  letter-spacing: 0.01em;
}

/* ── Empty state ────────────────────────────────────────── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 32px 0;
  font-size: 0.82rem;
  color: var(--muted-fg);
  text-align: center;
}
.empty-icon { color: var(--border); }

/* ── Scroll wrappers ────────────────────────────────────── */
.ev-table-wrap {
  max-height: 340px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}
.ev-table-wrap::-webkit-scrollbar { width: 5px; }
.ev-table-wrap::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

.team-list-wrap {
  max-height: 340px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}
.team-list-wrap::-webkit-scrollbar { width: 5px; }
.team-list-wrap::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

/* ── Evidências table ───────────────────────────────────── */
.ev-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.83rem;
}
.ev-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--card);
}
.ev-table th {
  text-align: left;
  font-size: 0.67rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--muted-fg);
  padding: 0 10px 12px;
  border-bottom: 1px solid var(--border);
}
.ev-table th.center, .ev-table td.center { text-align: center; }
.ev-table td {
  padding: 10px 10px;
  color: var(--fg);
  border-bottom: 1px solid color-mix(in oklab, var(--border) 50%, transparent);
  transition: background 0.12s;
}
.ev-table tr:hover td { background: color-mix(in oklab, var(--background) 60%, transparent); }
.ev-table tr:last-child td { border-bottom: none; }

.team-cell { display: inline-flex; align-items: center; gap: 8px; }
.team-dot {
  width: 24px; height: 24px;
  border-radius: 6px;
  background: color-mix(in oklab, var(--primary) 18%, transparent);
  color: var(--primary);
  font-size: 0.7rem;
  font-weight: 700;
  display: flex; align-items: center; justify-content: center;
}
.muted { color: var(--muted-fg); }

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}
.status-pill.synced {
  background: color-mix(in oklab, #4ade80 12%, transparent);
  color: #4ade80;
  border: 1px solid color-mix(in oklab, #4ade80 22%, transparent);
}
.status-pill.pending {
  background: color-mix(in oklab, var(--primary) 12%, transparent);
  color: var(--primary);
  border: 1px solid color-mix(in oklab, var(--primary) 22%, transparent);
}

/* ── Team list ──────────────────────────────────────────── */
.team-list { display: flex; flex-direction: column; gap: 2px; }
.team-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 8px;
  border-radius: 8px;
  transition: background 0.12s;
}
.team-row:hover { background: color-mix(in oklab, var(--background) 60%, transparent); }

.team-avatar {
  width: 34px; height: 34px;
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Sora', sans-serif;
  font-weight: 700; font-size: 0.8rem;
  color: #fff;
  flex-shrink: 0;
}
.team-info { flex: 1; min-width: 0; }
.team-name { font-size: 0.82rem; font-weight: 600; color: var(--fg); }
.team-sub {
  font-size: 0.72rem;
  color: var(--muted-fg);
  margin-top: 1px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.team-badge {
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--muted-fg);
  background: color-mix(in oklab, var(--border) 40%, transparent);
  padding: 2px 9px;
  border-radius: 999px;
  white-space: nowrap;
}
</style>
