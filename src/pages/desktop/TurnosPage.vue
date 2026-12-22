<template>
  <q-page class="turnos-page q-pa-lg">

    <!-- Header -->
    <div class="flex items-center justify-between q-mb-md">
      <div>
        <div class="text-h5 text-weight-bold">Controle de Turnos</div>
        <div class="text-caption text-grey-5 q-mt-xs">Acompanhamento diário de início de turno por equipe</div>
      </div>
      <div class="flex items-center gap-sm q-gutter-sm">
        <q-chip v-if="isToday" color="positive" text-color="white" icon="wifi_tethering" dense>
          Tempo real
        </q-chip>
        <q-btn outline dense icon="bar_chart" label="Ranking por Dia" color="teal"
          @click="openRanking" style="border-radius:8px;" />
        <q-btn unelevated icon="share" label="Compartilhar" color="primary"
          @click="showShare = true" style="border-radius:8px;" />
        <q-btn outline dense icon="refresh" label="Atualizar" color="grey-7"
          :loading="loading" @click="load" style="border-radius:8px;" />
      </div>
    </div>

    <!-- Filtros -->
    <div class="filter-bar q-mb-lg">
      <template v-if="!acumuladoMode">
        <q-input v-model="filterDate" type="date" label="Data" outlined dense clearable
          bg-color="surface" style="min-width:180px;" @update:model-value="onDateChange" />
      </template>
      <template v-else>
        <q-input v-model="acumFrom" type="date" label="De" outlined dense clearable
          bg-color="surface" style="min-width:155px;" @update:model-value="onAcumRangeChange" />
        <q-input v-model="acumTo" type="date" label="Até" outlined dense clearable
          bg-color="surface" style="min-width:155px;" @update:model-value="onAcumRangeChange" />
        <q-btn flat dense icon="today" color="primary" label="Hoje"
          @click="filterDate = todayStr(); acumuladoMode = false; acumuladoSet = new Set(); load()" />
      </template>
      <q-select v-model="filterBase" :options="basesList" label="Base"
        outlined dense clearable bg-color="surface" style="min-width:140px;" />
      <q-select v-model="filterProcesso" :options="processosList" label="Processo"
        outlined dense clearable bg-color="surface" style="min-width:130px;" />
      <q-select v-model="filterSupervisor" :options="supervisoresList" label="Supervisor"
        outlined dense clearable bg-color="surface" style="min-width:180px;" />
      <q-select v-model="filterCoordenador" :options="coordenadoresList" label="Coordenador"
        outlined dense clearable bg-color="surface" style="min-width:160px;" />
      <q-select v-model="filterGerencia" :options="gerentesList" label="Gerência"
        outlined dense clearable bg-color="surface" style="min-width:160px;" />
      <q-input v-model="search" outlined dense placeholder="Buscar equipe..."
        clearable bg-color="surface" style="min-width:180px;">
        <template #prepend><q-icon name="search" /></template>
      </q-input>
    </div>

    <!-- Busca direta em sessões ativas por nome de colaborador -->
    <div class="q-mb-lg" style="display:flex;gap:10px;align-items:center;">
      <q-input
        v-model="sessionSearch"
        outlined dense clearable bg-color="surface"
        placeholder="Buscar sessão..."
        style="max-width:220px;"
        @keyup.enter="searchActiveSessions"
      >
        <template #prepend><q-icon name="manage_search" /></template>
      </q-input>
      <q-btn unelevated dense color="primary" label="Buscar sessão" icon="search"
        :loading="searchingSession" @click="searchActiveSessions" style="border-radius:8px;" />
    </div>

    <!-- Resultado da busca de sessão -->
    <div v-if="sessionResults.length" class="q-mb-lg">
      <div class="text-caption text-grey-5 q-mb-sm">
        {{ sessionResults.length }} sessão(ões) ativa(s) encontrada(s) para "{{ sessionSearch }}"
      </div>
      <div v-for="s in sessionResults" :key="s.id"
        class="flex items-center q-pa-md q-mb-sm"
        style="background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.3);border-radius:12px;">
        <q-icon name="warning" color="negative" size="20px" class="q-mr-md" />
        <div class="flex-1">
          <div class="text-weight-bold">{{ s.colaborador }}</div>
          <div class="text-caption text-grey-5">Equipe: {{ s.prefixo || s.team_id }} · {{ s.data }}</div>
        </div>
        <q-btn unelevated dense icon="logout" color="negative" label="Remover" size="sm"
          style="border-radius:6px;"
          :loading="removingSessionId === s.id"
          @click="removeOrphanSession(s)" />
      </div>
    </div>
    <div v-else-if="sessionSearchDone && !sessionResults.length" class="q-mb-md text-caption text-grey-5">
      Nenhuma sessão ativa encontrada para "{{ sessionSearch }}".
    </div>

    <!-- KPI cards (clicáveis para filtrar) -->
    <div class="kpi-row q-mb-xl">
      <!-- Total -->
      <div class="kpi-card" :class="{ 'kpi-card--active': statusFilter === null }"
        @click="statusFilter = null">
        <div class="kpi-icon kpi-icon--neutral"><q-icon name="groups" size="22px" /></div>
        <div class="kpi-body">
          <div class="kpi-value">{{ totalEquipes }}</div>
          <div class="kpi-label">Total de equipes</div>
        </div>
      </div>

      <!-- Abriram turno (em_turno + encerrado) -->
      <div class="kpi-card" :class="{ 'kpi-card--active': statusFilter === 'abriu' }"
        @click="statusFilter = statusFilter === 'abriu' ? null : 'abriu'">
        <div class="kpi-icon kpi-icon--green"><q-icon name="login" size="22px" /></div>
        <div class="kpi-body">
          <div class="kpi-value" style="color:#22c55e;">{{ countAbriu }}</div>
          <div class="kpi-label">Iniciaram turno</div>
        </div>
      </div>

      <!-- Taxa de abertura -->
      <div class="kpi-card" style="cursor:default;">
        <div class="kpi-icon kpi-icon--amber"><q-icon name="percent" size="22px" /></div>
        <div class="kpi-body">
          <div class="kpi-value" style="color:#f59e0b;">{{ pctTexto(taxaAbertura) }}</div>
          <div class="kpi-label">Taxa de abertura</div>
        </div>
      </div>

      <!-- Não abriram -->
      <div class="kpi-card" :class="{ 'kpi-card--active': statusFilter === 'sem_turno' }"
        @click="statusFilter = statusFilter === 'sem_turno' ? null : 'sem_turno'">
        <div class="kpi-icon kpi-icon--red"><q-icon name="block" size="22px" /></div>
        <div class="kpi-body">
          <div class="kpi-value" style="color:#ef4444;">{{ countSemTurno }}</div>
          <div class="kpi-label">Não abriram turno</div>
        </div>
      </div>

      <!-- Justificadas -->
      <div class="kpi-card" :class="{ 'kpi-card--active': statusFilter === 'justificado' }"
        @click="statusFilter = statusFilter === 'justificado' ? null : 'justificado'">
        <div class="kpi-icon kpi-icon--teal"><q-icon name="rate_review" size="22px" /></div>
        <div class="kpi-body">
          <div class="kpi-value" style="color:#14b8a6;">{{ countJustificado }}</div>
          <div class="kpi-label">Justificadas</div>
        </div>
      </div>

      <!-- Em campo sem atividade -->
      <div class="kpi-card" :class="{ 'kpi-card--active': statusFilter === 'sem_atividade' }"
        @click="statusFilter = statusFilter === 'sem_atividade' ? null : 'sem_atividade'">
        <div class="kpi-icon kpi-icon--orange"><q-icon name="hourglass_empty" size="22px" /></div>
        <div class="kpi-body">
          <div class="kpi-value" style="color:#f97316;">{{ countSemAtividade }}</div>
          <div class="kpi-label">Em campo sem atividade</div>
        </div>
      </div>
    </div>

    <!-- Lista de equipes -->
    <div v-if="loading" class="team-list">
      <div v-for="n in 6" :key="n" class="team-row">
        <q-skeleton height="60px" style="border-radius:12px;" />
      </div>
    </div>

    <div v-else-if="filteredTeams.length === 0" class="empty-state">
      <q-icon name="search_off" size="56px" color="grey-7" />
      <div class="text-grey-5 q-mt-md">Nenhuma equipe encontrada</div>
    </div>

    <div v-else>
      <!-- Agrupamento por Gerência → Coordenador → Equipes -->
      <div v-for="gerGroup in groupedTeams" :key="gerGroup.gerencia" class="q-mb-xl">

        <!-- Cabeçalho Gerência -->
        <div class="group-header q-mb-md">
          <div class="group-header__line" />
          <div class="group-header__label">
            <q-icon name="corporate_fare" size="16px" class="q-mr-xs" />
            {{ gerGroup.gerencia || 'Sem Gerência' }}
            <q-badge class="q-ml-sm" color="grey-7" :label="gerGroup.total" />
          </div>
          <div class="group-header__line" />
          <!-- mini stats da gerência -->
          <div class="group-mini-stats">
            <span class="mini-stat mini-stat--green">
              <q-icon name="login" size="12px" /> {{ gerGroup.emTurno + gerGroup.encerrado }} iniciaram
            </span>
            <span class="mini-stat mini-stat--red q-ml-sm">
              <q-icon name="block" size="12px" /> {{ gerGroup.semTurno }} não iniciaram
            </span>
            <span v-if="gerGroup.justificado" class="mini-stat mini-stat--teal q-ml-sm">
              <q-icon name="rate_review" size="12px" /> {{ gerGroup.justificado }} justificada{{ gerGroup.justificado !== 1 ? 's' : '' }}
            </span>
          </div>
        </div>

        <!-- Coordenadores dentro da gerência -->
        <div v-for="coordGroup in gerGroup.coordenadores" :key="coordGroup.coordenador" class="q-mb-lg">
          <div class="coord-header q-mb-sm">
            <q-icon name="person_pin" size="14px" color="grey-5" class="q-mr-xs" />
            <span class="text-caption text-grey-4 text-weight-bold" style="letter-spacing:0.06em; text-transform:uppercase;">
              {{ coordGroup.coordenador || 'Sem Coordenador' }}
            </span>
            <span class="text-caption text-grey-6 q-ml-sm">· {{ coordGroup.teams.length }} equipe{{ coordGroup.teams.length !== 1 ? 's' : '' }}</span>
            <q-btn flat dense round icon="download" size="xs" color="grey-5" class="q-ml-sm"
              :loading="generating"
              @click.stop="downloadGroupQuick(coordGroup.coordenador || 'Sem Coordenador', coordGroup.teams)">
              <q-tooltip>Baixar imagem deste coordenador</q-tooltip>
            </q-btn>
          </div>

          <div class="team-list">
            <div
              v-for="team in coordGroup.teams" :key="team.id"
              class="team-row"
              :class="`team-row--${team.status}`"
            >
              <!-- Status stripe -->
              <div class="team-row__stripe" :class="`stripe--${team.status}`" />

              <!-- Prefixo badge -->
              <div class="team-badge" :class="`team-badge--${team.status}`">
                {{ team.prefixo }}
              </div>

              <!-- Info principal -->
              <div class="team-info flex-1">
                <div class="team-info__nome">{{ team.nome }}</div>
                <div class="team-info__sub">
                  <span class="q-mr-md"><q-icon name="person" size="12px" class="q-mr-xs" />{{ team.supervisor || '—' }}</span>
                </div>
              </div>

              <!-- Membros em sessão ou do dia -->
              <div
                class="team-members"
                v-if="team.activeMembers.length || team.servicoColabs.length"
                :style="team.activeMembers.length ? 'cursor:pointer' : ''"
                @click.stop="team.activeMembers.length && openMembersDialog(team)"
              >
                <q-tooltip v-if="team.activeMembers.length">Ver e gerenciar colaboradores em turno</q-tooltip>
                <q-avatar
                  v-for="(m, i) in (team.activeMembers.length ? team.activeMembers : team.servicoColabs).slice(0, 4)"
                  :key="i"
                  size="28px" color="primary" text-color="white"
                  class="member-avatar"
                  :style="`z-index:${4 - i}; margin-left:${i === 0 ? '0' : '-8px'};`"
                >{{ initials(m) }}</q-avatar>
                <div
                  v-if="(team.activeMembers.length || team.servicoColabs.length) > 4"
                  class="member-more"
                >+{{ (team.activeMembers.length || team.servicoColabs.length) - 4 }}</div>
              </div>

              <!-- Serviços do dia -->
              <div class="team-count" v-if="team.servicosCount > 0">
                <q-icon name="receipt_long" size="14px" color="grey-5" />
                <span class="text-caption q-ml-xs">{{ team.servicosCount }} serv.</span>
              </div>

              <!-- Hora início -->
              <div class="team-time" v-if="team.firstAt">
                <q-icon name="schedule" size="14px" color="grey-6" />
                <span class="text-caption q-ml-xs text-grey-5">{{ team.firstAt }}</span>
              </div>

              <!-- Status pill -->
              <q-chip
                dense size="sm"
                :color="statusColor(team.status)"
                text-color="white"
                :icon="statusIcon(team.status)"
                class="status-chip"
                :style="team.activeMembers.length ? 'cursor:pointer' : ''"
                @click.stop="team.activeMembers.length && openMembersDialog(team)"
              >
                {{ statusLabel(team.status) }}
                <q-tooltip v-if="team.activeMembers.length">Clique para gerenciar colaboradores</q-tooltip>
                <q-tooltip v-else-if="team.status === 'justificado'">{{ justificativas[team.id]?.motivo }}</q-tooltip>
              </q-chip>

              <!-- Botão gerenciar colaboradores (apenas em_turno) -->
              <q-btn
                v-if="team.activeMembers.length"
                unelevated dense icon="manage_accounts" color="amber" text-color="dark"
                size="xs" style="border-radius:6px; padding:2px 8px;"
                @click.stop="openMembersDialog(team)"
              >
                <span class="q-ml-xs text-caption text-weight-bold">Gerenciar</span>
                <q-tooltip>Ver e remover colaboradores em turno ativo</q-tooltip>
              </q-btn>

              <!-- Botão Justificar (equipes sem turno + canJustify) -->
              <q-btn
                v-if="(team.status === 'sem_turno' || team.status === 'justificado') && canJustify"
                unelevated dense
                :icon="justificativas[team.id] ? 'edit_note' : 'rate_review'"
                :color="justificativas[team.id] ? 'teal-8' : 'orange-9'"
                text-color="white"
                size="xs" style="border-radius:6px; padding:2px 8px;"
                @click.stop="openJustifyDialog(team)"
              >
                <span class="q-ml-xs text-caption text-weight-bold">
                  {{ justificativas[team.id] ? 'Ver/Editar' : 'Justificar' }}
                </span>
                <q-tooltip>{{ justificativas[team.id] ? justificativas[team.id].motivo : 'Registrar motivo de não abertura' }}</q-tooltip>
              </q-btn>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Dialog: Colaboradores em turno ───────────────── -->
    <q-dialog v-model="showMembersDialog">
      <q-card style="min-width:340px; max-width:420px; border-radius:16px;">
        <q-card-section class="q-pb-sm">
          <div class="text-h6 text-weight-bold flex items-center" style="gap:10px">
            <q-icon name="group" color="primary" />
            <div>
              <div>{{ dialogTeam?.prefixo }}</div>
              <div class="text-caption text-grey-5 text-weight-regular">{{ dialogTeam?.nome }}</div>
            </div>
          </div>
        </q-card-section>
        <q-separator />
        <q-card-section class="q-pt-md q-pb-sm">
          <div class="text-caption text-grey-5 q-mb-sm">Colaboradores em turno ativo</div>
          <div v-for="s in dialogTeam?.sessions" :key="s.id"
            class="flex items-center q-py-sm"
            style="border-bottom:1px solid rgba(255,255,255,0.06)">
            <q-avatar size="36px" color="primary" text-color="white" class="q-mr-md">
              {{ initials(s.colaborador) }}
            </q-avatar>
            <span class="flex-1 text-body2">{{ s.colaborador }}</span>
            <q-btn
              flat round dense icon="logout" color="negative" size="sm"
              :loading="removingSessionId === s.id"
              @click="removeSessionFromTurno(s)"
            >
              <q-tooltip>Remover do turno</q-tooltip>
            </q-btn>
          </div>
          <div v-if="!dialogTeam?.sessions?.length" class="text-grey-5 text-center q-py-md">
            Nenhum colaborador em turno
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Fechar" color="grey-5" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ── Dialog: Compartilhar no WhatsApp ─────────────── -->
    <q-dialog v-model="showShare" persistent>
      <q-card style="min-width:480px; max-width:560px; border-radius:18px;">
        <q-card-section class="q-pb-sm">
          <div class="text-h6 text-weight-bold flex items-center q-gutter-sm">
            <q-icon name="share" color="primary" />
            <span>Compartilhar no WhatsApp</span>
          </div>
          <div class="text-caption text-grey-5 q-mt-xs">
            Gera uma imagem pronta para enviar no WhatsApp
          </div>
        </q-card-section>
        <q-separator />

        <q-card-section>
          <!-- Período do compartilhamento -->
          <div class="text-caption text-grey-5 q-mb-sm text-weight-bold" style="letter-spacing:.06em; text-transform:uppercase;">Período</div>
          <div class="row q-gutter-sm q-mb-lg">
            <q-input v-model="shareFrom" type="date" label="De" outlined dense bg-color="surface"
              style="flex:1;" :loading="shareLoadingData" />
            <q-input v-model="shareTo" type="date" label="Até" outlined dense bg-color="surface"
              style="flex:1;" :loading="shareLoadingData" />
          </div>

          <!-- Agrupar por -->
          <div class="text-caption text-grey-5 q-mb-sm text-weight-bold" style="letter-spacing:.06em; text-transform:uppercase;">Agrupar por</div>
          <div class="share-group-btns q-mb-md">
            <button
              v-for="opt in shareGroupOpts" :key="opt.value"
              class="share-group-btn"
              :class="{ 'share-group-btn--active': shareGroupBy === opt.value }"
              @click="shareGroupBy = opt.value"
            >
              <q-icon :name="opt.icon" size="18px" class="q-mr-xs" />
              {{ opt.label }}
            </button>
          </div>

          <!-- Mostrar -->
          <div class="text-caption text-grey-5 q-mb-sm text-weight-bold" style="letter-spacing:.06em; text-transform:uppercase;">Mostrar</div>
          <div class="share-group-btns q-mb-lg">
            <button class="share-group-btn" :class="{ 'share-group-btn--active': shareStatusFilter === 'all' }"
              @click="shareStatusFilter = 'all'">
              <q-icon name="groups" size="18px" class="q-mr-xs" /> Todas
            </button>
            <button class="share-group-btn" :class="{ 'share-group-btn--active': shareStatusFilter === 'abriu' }"
              @click="shareStatusFilter = 'abriu'" style="color:#22c55e">
              <q-icon name="login" size="18px" class="q-mr-xs" /> Abriram
            </button>
            <button class="share-group-btn" :class="{ 'share-group-btn--active': shareStatusFilter === 'sem_turno' }"
              @click="shareStatusFilter = 'sem_turno'" style="color:#ef4444">
              <q-icon name="block" size="18px" class="q-mr-xs" /> Não Abriram
            </button>
          </div>

          <!-- Preview do card -->
          <div class="share-preview" ref="sharePreviewRef">
            <div class="sp-header">
              <div class="sp-brand">
                <span class="sp-logo">SIDI-E</span>
                <span class="sp-company">CGB ENERGIA</span>
              </div>
              <div class="sp-date">{{ shareDate }}</div>
            </div>

            <div class="sp-title">CONTROLE DE TURNOS</div>
            <div class="sp-context">
              <span v-if="filterBase">Base: {{ filterBase }}</span>
              <span v-if="filterBase && filterProcesso"> · </span>
              <span v-if="filterProcesso">Processo: {{ filterProcesso }}</span>
              <span v-if="!filterBase && !filterProcesso">Todas as equipes</span>
            </div>

            <!-- Stats globais -->
            <div class="sp-stats">
              <div class="sp-stat">
                <div class="sp-stat__val">{{ shareTotalEquipes }}</div>
                <div class="sp-stat__lbl">Total</div>
              </div>
              <div class="sp-stat sp-stat--green">
                <div class="sp-stat__val">{{ shareCountAbriu }}</div>
                <div class="sp-stat__lbl">Abriram</div>
              </div>
              <div class="sp-stat sp-stat--red">
                <div class="sp-stat__val">{{ shareCountSemTurno }}</div>
                <div class="sp-stat__lbl">Não Abriram</div>
              </div>
            </div>
            <div v-if="shareCountJust" class="sp-context">
              {{ shareCountJust }} equipe{{ shareCountJust !== 1 ? 's justificadas' : ' justificada' }} (fora do cálculo da taxa)
            </div>

            <!-- Barra de progresso -->
            <div class="sp-progress-wrap">
              <div class="sp-progress-bar">
                <div class="sp-progress-fill" :style="`width:${sharePct || 0}%`" />
              </div>
              <span class="sp-progress-pct">{{ pctTexto(sharePct) }} abriram turno</span>
            </div>

            <!-- Grupos -->
            <div class="sp-groups">
              <div v-for="grp in shareGroups" :key="grp.label" class="sp-group">
                <div class="sp-group__header">
                  <span class="sp-group__name">{{ grp.label }}</span>
                  <div class="sp-group__stats">
                    <span class="sp-gs--green">✓ {{ grp.abriu }}</span>
                    <span class="sp-gs--red">✗ {{ grp.nao }}</span>
                    <span v-if="grp.just" class="sp-gs--teal">J {{ grp.just }}</span>
                  </div>
                </div>
                <div v-for="t in grp.teams.slice(0, 12)" :key="t.id" class="sp-team">
                  <span class="sp-team__dot" :class="`sp-dot--${exportStyle(t.status).dot}`" />
                  <span class="sp-team__prefix">{{ t.prefixo }}</span>
                  <span class="sp-team__status">{{ exportStyle(t.status).label }}</span>
                </div>
                <div v-if="grp.teams.length > 12" class="sp-team sp-team--more">
                  + {{ grp.teams.length - 12 }} equipes
                </div>
              </div>
            </div>

            <div class="sp-footer">Gerado por SIDI-E · CGB ENERGIA</div>
          </div>
        </q-card-section>

        <q-separator />
        <q-card-actions align="right" class="q-pa-md q-gutter-sm">
          <q-btn flat label="Fechar" v-close-popup />
          <q-btn outline color="teal" icon="donut_large" label="Gráfico por Processo"
            :loading="generating" @click="showDonutPeriod = true" />
          <q-btn unelevated color="primary" icon="download" label="Baixar Imagem"
            :loading="generating" @click="downloadImage" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ── Dialog: Ranking por Dia ──────────────────────── -->
    <q-dialog v-model="showRanking" full-width>
      <q-card style="max-width:720px; border-radius:18px;">
        <q-card-section class="q-pb-sm">
          <div class="text-h6 text-weight-bold flex items-center q-gutter-sm">
            <q-icon name="bar_chart" color="teal" />
            <span>Ranking por Dia</span>
          </div>
          <div class="text-caption text-grey-5 q-mt-xs">Compare, dia a dia, quantas equipes abriram turno e quantas registraram serviço</div>
        </q-card-section>
        <q-separator />

        <q-card-section class="q-pt-md q-pb-sm">
          <div class="row q-gutter-sm items-center">
            <q-input v-model="rankingFrom" type="date" label="De" outlined dense bg-color="surface" style="width:160px;" />
            <q-input v-model="rankingTo"   type="date" label="Até" outlined dense bg-color="surface" style="width:160px;" />
            <q-btn unelevated color="teal" label="Buscar" icon="search"
              :loading="rankingLoading" @click="loadRanking" style="border-radius:8px;" />
            <q-toggle v-model="rankingUteis" label="Apenas dias úteis" color="teal"
              @update:model-value="loadRanking" />
            <q-space />
            <q-btn-toggle
              v-model="rankingOrder" dense unelevated
              :options="[{label:'Piores primeiro', value:'asc'},{label:'Melhores primeiro', value:'desc'},{label:'Por data', value:'data'}]"
              color="grey-8" text-color="white" toggle-color="teal"
              style="font-size:11px;"
              @update:model-value="sortRanking"
            />
          </div>
        </q-card-section>

        <q-card-section class="q-pt-sm" style="max-height:60vh; overflow:auto;">
          <div v-if="rankingLoading" class="flex flex-center q-py-xl">
            <q-spinner-dots color="teal" size="36px" />
          </div>
          <div v-else-if="!rankingRows.length" class="text-grey-5 text-center q-py-xl">
            Nenhum dado encontrado para o período.
          </div>
          <template v-else>
          <div class="rank-legend">
            <span><i class="rank-legend__swatch rank-legend__swatch--open" /> Abriram turno</span>
            <span><i class="rank-legend__swatch rank-legend__swatch--svc" /> Registraram serviço</span>
            <span class="muted">Equipes justificadas ficam fora do cálculo das taxas</span>
            <span v-if="rankingLogStart" class="muted">
              "Sem atividade" disponível a partir de {{ formatDateBR(rankingLogStart) }}
            </span>
          </div>
          <table class="ranking-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Data</th>
                <th class="th-center">Abriram</th>
                <th class="th-center">Com serviço</th>
                <th class="th-center">Sem atividade</th>
                <th class="th-center">Justif.</th>
                <th class="th-center">Total</th>
                <th style="width:180px;">Abertura × Serviço</th>
                <th class="th-right">% Abert.</th>
                <th class="th-right">% Serv.</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in rankingRows" :key="row.data"
                :class="['rank-row', row.pct < 50 ? 'row-danger' : row.pct < 80 ? 'row-warn' : 'row-ok']"
                tabindex="0" title="Ver equipes sem atividade"
                @click="openIdleTeams(row)" @keydown.enter="openIdleTeams(row)">
                <td class="rank-pos">{{ i + 1 }}</td>
                <td class="rank-date">{{ formatDateBR(row.data) }}</td>
                <td class="rank-num">{{ row.abriram }}</td>
                <td class="rank-num">{{ row.comServico }}</td>
                <td class="rank-num" :class="{ 'rank-idle': row.semAtividade > 0, muted: row.semAtividade == null }">
                  {{ row.semAtividade == null ? '—' : row.semAtividade }}
                </td>
                <td class="rank-num" :class="{ muted: !row.justificadas }">{{ row.justificadas }}</td>
                <td class="rank-num muted">{{ row.total }}</td>
                <td>
                  <div class="rank-bar-wrap">
                    <div class="rank-bar-fill rank-bar-fill--open" :style="`width:${row.pct}%; background:${rankColor(row.pct)}`" />
                    <div class="rank-bar-fill rank-bar-fill--svc" :style="`width:${row.pctServ}%; background:${rankColor(row.pct)}`" />
                  </div>
                </td>
                <td class="rank-pct" :style="`color:${rankColor(row.pct)}`">{{ row.pct }}%</td>
                <td class="rank-pct muted">{{ row.pctServ }}%</td>
              </tr>
            </tbody>
          </table>
          </template>
        </q-card-section>

        <q-separator />
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat label="Fechar" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ── Dialog: Equipes sem atividade no dia ──────────── -->
    <q-dialog v-model="showIdle">
      <q-card style="width:620px; max-width:94vw; border-radius:16px;">
        <q-card-section class="q-pb-sm">
          <div class="text-h6 text-weight-bold flex items-center q-gutter-sm">
            <q-icon name="hourglass_empty" color="orange-7" />
            <span>Sem atividade em {{ idleDate ? formatDateBR(idleDate) : '' }}</span>
          </div>
          <div class="text-caption text-grey-5 q-mt-xs">
            {{ idleTeams.length }} {{ idleTeams.length === 1 ? 'equipe abriu' : 'equipes abriram' }} turno e não registraram serviço
          </div>
        </q-card-section>
        <q-separator />

        <q-list separator style="max-height:60vh; overflow-y:auto;">
          <q-item v-for="team in idleTeams" :key="team.id">
            <q-item-section side>
              <q-badge color="orange-8" class="q-pa-xs">{{ team.prefixo }}</q-badge>
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ team.nome || '—' }}</q-item-label>
              <q-item-label caption>
                Supervisor: {{ team.supervisor || '—' }} · Coordenador: {{ team.coordenador || '—' }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <q-separator />
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat label="Fechar" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ── Dialog: Justificativa ─────────────────────────── -->
    <q-dialog v-model="showJustifyDialog" persistent>
      <q-card style="min-width:380px; max-width:460px; border-radius:16px;">
        <q-card-section class="q-pb-sm">
          <div class="text-h6 text-weight-bold flex items-center" style="gap:10px">
            <q-icon name="rate_review" color="orange-7" />
            <div>
              <div>Justificativa — {{ justifyTeam?.prefixo }}</div>
              <div class="text-caption text-grey-5 text-weight-regular">{{ justifyTeam?.nome }}</div>
            </div>
          </div>
        </q-card-section>
        <q-separator />
        <q-card-section class="q-pt-md">
          <q-input
            v-model="justifyMotivo"
            outlined autogrow
            label="Motivo da não abertura de turno"
            placeholder="Ex: equipe de sobreaviso, folga programada..."
            maxlength="500"
            counter
            :hint="justificativas[justifyTeam?.id]?.created_by ? `Registrado por: ${justificativas[justifyTeam?.id].created_by}` : ''"
          />
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md q-gutter-sm">
          <q-btn flat label="Cancelar" color="grey-5" v-close-popup />
          <q-btn
            unelevated color="orange-9" label="Salvar justificativa"
            icon="save" :loading="savingJustify"
            :disable="!justifyMotivo.trim()"
            @click="saveJustificativa"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ── Dialog: Período do Gráfico por Processo ───────── -->
    <q-dialog v-model="showDonutPeriod">
      <q-card style="min-width:420px; border-radius:18px;">
        <q-card-section class="q-pb-sm">
          <div class="text-h6 text-weight-bold flex items-center q-gutter-sm">
            <q-icon name="donut_large" color="teal" />
            <span>Gráfico por Processo</span>
          </div>
          <div class="text-caption text-grey-5 q-mt-xs">Selecione o período para o gráfico</div>
        </q-card-section>
        <q-separator />

        <q-card-section class="q-gutter-md">
          <!-- Tipo de período -->
          <div class="donut-period-opts">
            <button
              v-for="opt in donutPeriodOpts" :key="opt.value"
              class="share-group-btn"
              :class="{ 'share-group-btn--active': donutPeriod === opt.value }"
              @click="donutPeriod = opt.value"
            >
              <q-icon :name="opt.icon" size="16px" class="q-mr-xs" />
              {{ opt.label }}
            </button>
          </div>

          <!-- Intervalo personalizado -->
          <div v-if="donutPeriod === 'range'" class="row q-gutter-sm q-mt-xs">
            <q-input v-model="donutDateFrom" type="date" label="De" outlined dense
              bg-color="surface" style="flex:1;" />
            <q-input v-model="donutDateTo" type="date" label="Até" outlined dense
              bg-color="surface" style="flex:1;" />
          </div>

          <!-- Info do período selecionado -->
          <div class="text-caption text-grey-5 q-mt-xs">
            <q-icon name="info" size="13px" class="q-mr-xs" />
            <span v-if="donutPeriod === 'date'">Usa os dados do dia selecionado nos filtros ({{ formatDateBR(filterDate || todayStr()) }})</span>
            <span v-else-if="donutPeriod === 'range'">Equipes que registraram ao menos um serviço no intervalo</span>
            <span v-else>Todas as equipes que já registraram serviço na base</span>
          </div>
        </q-card-section>

        <q-separator />
        <q-card-actions align="right" class="q-pa-md q-gutter-sm">
          <q-btn flat label="Cancelar" v-close-popup />
          <q-btn unelevated color="teal" icon="download" label="Gerar Imagem"
            :loading="generating" @click="downloadDonutChart" />
        </q-card-actions>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useTeamsStore } from 'src/stores/teams'
import { useAuthStore } from 'src/stores/auth'
import { supabase } from 'src/services/supabase'
import { hojeBrasilia, inicioDiaBrasilia, fimDiaBrasilia } from 'src/services/dateBR'
import { useQuasar } from 'quasar'

const teamsStore = useTeamsStore()
const authStore  = useAuthStore()
const $q = useQuasar()

// ── Justificativas ────────────────────────────────────
const JUSTIFY_EMAIL = 'marcus.vinicius@cgbengenharia.com.br'
// Supervisores são marcados como "editor" no portal
const canJustify = computed(() =>
  authStore.isSuperAdmin ||
  authStore.desktopUser?.email === JUSTIFY_EMAIL ||
  authStore.portalRole === 'editor'
)

const justificativas        = ref({})  // { [team_id]: { motivo, created_by } }
const showJustifyDialog     = ref(false)
const justifyTeam           = ref(null)
const justifyMotivo         = ref('')
const savingJustify         = ref(false)

function openJustifyDialog (team) {
  justifyTeam.value  = team
  justifyMotivo.value = justificativas.value[team.id]?.motivo || ''
  showJustifyDialog.value = true
}

async function saveJustificativa () {
  if (!justifyMotivo.value.trim()) return
  savingJustify.value = true
  const date  = filterDate.value || todayStr()
  const email = authStore.desktopUser?.email || ''
  try {
    const { error } = await supabase.from('turnos_justificativas').upsert(
      {
        team_id:    justifyTeam.value.id,
        data:       date,
        motivo:     justifyMotivo.value.trim(),
        created_by: email
      },
      { onConflict: 'team_id,data' }
    )
    if (error) throw error
    justificativas.value = {
      ...justificativas.value,
      [justifyTeam.value.id]: { motivo: justifyMotivo.value.trim(), created_by: email }
    }
    showJustifyDialog.value = false
    $q.notify({ type: 'positive', message: 'Justificativa registrada.' })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao salvar: ' + e.message })
  } finally {
    savingJustify.value = false
  }
}

const shareJustificadas = ref({})

async function fetchJustificativas (date) {
  const { data, error } = await supabase
    .from('turnos_justificativas')
    .select('team_id, motivo, created_by')
    .eq('data', date)
  if (error) throw error
  const map = {}
  for (const row of (data || [])) map[row.team_id] = { motivo: row.motivo, created_by: row.created_by }
  return map
}

async function loadJustificativas (date) {
  try {
    justificativas.value = await fetchJustificativas(date)
  } catch {
    justificativas.value = {}
  }
}

const loading        = ref(false)
const activeSessions = ref([])
const servicesDay    = ref([])
const acumuladoMode  = ref(false)
const acumuladoSet   = ref(new Set())
const acumFrom       = ref(null)
const acumTo         = ref(null)
const filterDate     = ref(todayStr())
const filterBase         = ref(null)
const filterProcesso     = ref(null)
const filterSupervisor   = ref(null)
const filterCoordenador  = ref(null)
const filterGerencia     = ref(null)
const search         = ref('')
const statusFilter   = ref(null)

// ── Busca direta em active_sessions por nome ──────────
const sessionSearch    = ref('')
const sessionResults   = ref([])
const searchingSession = ref(false)
const sessionSearchDone = ref(false)

async function searchActiveSessions () {
  const q = sessionSearch.value.trim()
  if (!q) return
  searchingSession.value = true
  sessionSearchDone.value = false
  try {
    const { data, error } = await supabase
      .from('active_sessions')
      .select('id, team_id, prefixo, colaborador, data')
      .ilike('colaborador', `%${q}%`)
    if (error) throw error
    sessionResults.value = data || []
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro: ' + e.message })
    sessionResults.value = []
  } finally {
    searchingSession.value = false
    sessionSearchDone.value = true
  }
}

async function removeOrphanSession (session) {
  removingSessionId.value = session.id
  try {
    const { error } = await supabase.from('active_sessions').delete().eq('id', session.id)
    if (error) throw error
    sessionResults.value = sessionResults.value.filter(s => s.id !== session.id)
    activeSessions.value  = activeSessions.value.filter(s => s.id !== session.id)
    $q.notify({ type: 'positive', message: `${session.colaborador} removido do turno.` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao remover: ' + e.message })
  } finally {
    removingSessionId.value = null
  }
}

// ── Gerenciar colaboradores do turno ──────────────────
const showMembersDialog  = ref(false)
const dialogTeam         = ref(null)   // { prefixo, sessions: [{id, colaborador}] }
const removingSessionId  = ref(null)

function openMembersDialog (team) {
  const sessions = activeSessionsFullMap.value[team.id] || []
  if (!sessions.length) return
  dialogTeam.value = { prefixo: team.prefixo, nome: team.nome, sessions: [...sessions] }
  showMembersDialog.value = true
}

async function removeSessionFromTurno (session) {
  removingSessionId.value = session.id
  try {
    const { error } = await supabase.from('active_sessions').delete().eq('id', session.id)
    if (error) throw error
    // Atualiza reativo local
    activeSessions.value = activeSessions.value.filter(s => s.id !== session.id)
    if (dialogTeam.value) {
      dialogTeam.value.sessions = dialogTeam.value.sessions.filter(s => s.id !== session.id)
      if (!dialogTeam.value.sessions.length) showMembersDialog.value = false
    }
    $q.notify({ type: 'positive', message: `${session.colaborador} removido do turno.` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao remover: ' + e.message })
  } finally {
    removingSessionId.value = null
  }
}

// ── Compartilhar ──────────────────────────────────────
const showShare           = ref(false)
const shareGroupBy        = ref('coordenador')
const shareStatusFilter   = ref('all') // 'all' | 'abriu' | 'sem_turno'
const generating          = ref(false)
const sharePreviewRef     = ref(null)
const shareFrom           = ref(todayStr())
const shareTo             = ref(todayStr())
const shareLoadingData    = ref(false)
const shareActiveSessions = ref([])
const shareServicesDay    = ref([])
const shareIsRange        = computed(() => shareFrom.value && shareTo.value && shareFrom.value !== shareTo.value)
const shareDate           = computed(() => shareIsRange.value ? `${formatDateBR(shareFrom.value)} a ${formatDateBR(shareTo.value)}` : formatDateBR(shareFrom.value || todayStr()))

// PostgREST corta em 1000 linhas por requisição; busca em lotes até acabar
async function fetchAllRows (build) {
  const PAGE = 1000
  const all = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1)
    if (error) throw error
    all.push(...(data || []))
    if (!data || data.length < PAGE) break
  }
  return all
}

const sessionsQuery = () =>
  supabase.from('active_sessions')
    .select('id, team_id, prefixo, colaborador, data')
    .order('prefixo').order('id')

// Sessões esquecidas abertas de dias anteriores não contam como "Em campo"
const sessionsOfDay = (date) => () => sessionsQuery().eq('data', date)

const servicesQuery = (start, end) => () =>
  supabase.from('services')
    .select('team_id, activity_name, colaboradores, created_at')
    .gte('created_at', start).lte('created_at', end)
    .order('created_at').order('id')

async function loadShareData () {
  const from = shareFrom.value || todayStr()
  const to   = shareTo.value   || from
  shareLoadingData.value = true
  try {
    if (shareIsRange.value) {
      // Range: use RPC to get distinct team_ids with services in period
      const { data, error } = await supabase.rpc('get_teams_with_services', {
        date_from: inicioDiaBrasilia(from),
        date_to:   fimDiaBrasilia(to)
      })
      if (error) throw error
      shareActiveSessions.value = []
      shareServicesDay.value    = (data || []).map(r => ({ team_id: r.team_id }))
      shareJustificadas.value   = {} // justificativa vale para um dia, não para intervalos
    } else {
      // Single day: fetch full service rows
      const start = inicioDiaBrasilia(from)
      const end   = fimDiaBrasilia(from)
      const [sess, svc, just] = await Promise.all([
        fetchAllRows(sessionsOfDay(from)),
        fetchAllRows(servicesQuery(start, end)),
        fetchJustificativas(from)
      ])
      shareActiveSessions.value = sess
      shareServicesDay.value    = svc
      shareJustificadas.value   = just
    }
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao carregar: ' + e.message })
  } finally {
    shareLoadingData.value = false
  }
}

watch([shareFrom, shareTo], () => { if (shareFrom.value) loadShareData() })
watch(showShare, val => {
  if (val) {
    shareFrom.value = filterDate.value || todayStr()
    shareTo.value   = filterDate.value || todayStr()
    loadShareData()
  }
})

// ── Gráfico por Processo ───────────────────────────────
const showDonutPeriod = ref(false)
const donutPeriod     = ref('date')
const donutDateFrom   = ref(todayStr())
const donutDateTo     = ref(todayStr())
const donutPeriodOpts = [
  { value: 'date',  label: 'Data atual',        icon: 'today' },
  { value: 'range', label: 'Intervalo',          icon: 'date_range' },
  { value: 'all',   label: 'Acumulado geral',    icon: 'all_inclusive' }
]

const shareGroupOpts = [
  { value: 'coordenador', label: 'Coordenador', icon: 'person_pin' },
  { value: 'base',        label: 'Base',         icon: 'location_on' },
  { value: 'processo',    label: 'Processo',     icon: 'category' }
]

let refreshInterval = null

function todayStr () {
  return hojeBrasilia()
}

function formatDateBR (iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

const isToday = computed(() => filterDate.value === todayStr() || !filterDate.value)

// Apenas equipes ativas — inativas não participam do controle de turnos
const activeTeams = computed(() => teamsStore.teams.filter(t => (t.status || 'ativo') !== 'inativo'))

// ── Listas de filtros ─────────────────────────────────
const basesList = computed(() => {
  const s = new Set(activeTeams.value.map(t => t.base).filter(Boolean))
  return [...s].sort()
})
const processosList = ['GERE', 'GOMAN', 'GSTC']

const supervisoresList = computed(() => {
  const s = new Set(activeTeams.value.map(t => t.supervisor).filter(Boolean))
  return [...s].sort()
})
const coordenadoresList = computed(() => {
  const s = new Set(activeTeams.value.map(t => t.coordenador).filter(Boolean))
  return [...s].sort()
})
const gerentesList = computed(() => {
  const s = new Set(activeTeams.value.map(t => t.gerencia).filter(Boolean))
  return [...s].sort()
})

// ── Status helpers ─────────────────────────────────────
function statusLabel (s) {
  if (s === 'em_turno')    return 'Em Campo'
  if (s === 'encerrado')   return 'Encerrado'
  if (s === 'justificado') return 'Justificado'
  return 'Sem Turno'
}
function statusColor (s) {
  if (s === 'em_turno')    return 'positive'
  if (s === 'encerrado')   return 'blue-grey'
  if (s === 'justificado') return 'teal-8'
  return 'negative'
}
function statusIcon (s) {
  if (s === 'em_turno')    return 'login'
  if (s === 'encerrado')   return 'check_circle'
  if (s === 'justificado') return 'rate_review'
  return 'block'
}

const abriuTurno = s => s === 'em_turno' || s === 'encerrado'

// Equipes justificadas saem do cálculo da taxa; sem base de cálculo retorna null
const pctAbertura = (abriu, total, justificadas) =>
  total > justificadas ? Math.round(abriu / (total - justificadas) * 100) : null
const pctTexto = pct => pct == null ? '—' : `${pct}%`

// Cores e textos usados na prévia e nas imagens do WhatsApp
const exportStyle = s => {
  if (s === 'justificado') return { color: '#14b8a6', bg: 'rgba(20,184,166,0.08)', label: 'Justificado', dot: 'teal' }
  if (s === 'sem_turno')   return { color: '#ef4444', bg: 'rgba(239,68,68,0.06)', label: 'Não Abriu', dot: 'red' }
  return { color: '#22c55e', bg: 'rgba(34,197,94,0.07)', label: s === 'em_turno' ? 'Em Campo' : 'Encerrado', dot: 'green' }
}

function initials (nome) {
  if (!nome) return '?'
  const parts = nome.trim().split(' ').filter(Boolean)
  return parts.length === 1 ? parts[0][0] : parts[0][0] + parts[parts.length - 1][0]
}

// ── Dados brutos → mapa por team_id ──────────────────
const activeMap = computed(() => {
  const m = {}
  for (const s of activeSessions.value) {
    if (!m[s.team_id]) m[s.team_id] = []
    m[s.team_id].push(s.colaborador)
  }
  return m
})

// Mapa com objetos completos de sessão (para poder remover pelo id)
const activeSessionsFullMap = computed(() => {
  const m = {}
  for (const s of activeSessions.value) {
    if (!m[s.team_id]) m[s.team_id] = []
    m[s.team_id].push(s)
  }
  return m
})

const servicesMap = computed(() => {
  const m = {}
  for (const svc of servicesDay.value) {
    const tid = svc.team_id
    if (!m[tid]) m[tid] = { count: 0, colaboradores: new Set(), firstAt: null }
    m[tid].count++
    for (const c of (svc.colaboradores || [])) m[tid].colaboradores.add(c)
    const t = formatTime(svc.created_at)
    if (!m[tid].firstAt || svc.created_at < m[tid].firstAt) m[tid].firstAt = svc.created_at
  }
  // convert sets to arrays and format time
  for (const tid of Object.keys(m)) {
    m[tid].colaboradores = [...m[tid].colaboradores]
    m[tid].firstAt = m[tid].firstAt ? formatTime(m[tid].firstAt) : null
  }
  return m
})

// ── Equipes enriquecidas ───────────────────────────────
const allTeamsEnriched = computed(() =>
  activeTeams.value.map(team => {
    if (acumuladoMode.value) {
      const hadActivity = acumuladoSet.value.has(team.id)
      return {
        ...team,
        status: hadActivity ? 'encerrado' : 'sem_turno',
        activeMembers: [],
        servicoColabs: [],
        servicosCount: 0,
        firstAt: null
      }
    }

    const activeMembers  = activeMap.value[team.id] || []
    const svcData        = servicesMap.value[team.id] || { count: 0, colaboradores: [], firstAt: null }
    const isActive       = activeMembers.length > 0
    const hadActivity    = svcData.count > 0

    let status
    if (isActive) status = 'em_turno'
    else if (hadActivity) status = 'encerrado'
    else if (justificativas.value[team.id]) status = 'justificado'
    else status = 'sem_turno'

    return {
      ...team,
      status,
      activeMembers,
      servicoColabs: svcData.colaboradores,
      servicosCount: svcData.count,
      firstAt: isActive ? null : svcData.firstAt
    }
  })
)

// ── Filtros ───────────────────────────────────────────
const filteredTeams = computed(() => {
  const q = search.value.trim().toLowerCase()
  return allTeamsEnriched.value.filter(t => {
    if (statusFilter.value === 'abriu' && !abriuTurno(t.status)) return false
    if (statusFilter.value === 'sem_turno' && t.status !== 'sem_turno') return false
    if (statusFilter.value === 'justificado' && t.status !== 'justificado') return false
    if (statusFilter.value === 'sem_atividade' && !(t.status === 'em_turno' && t.servicosCount === 0)) return false
    if (filterBase.value && t.base !== filterBase.value) return false
    if (filterProcesso.value && t.processo !== filterProcesso.value) return false
    if (filterSupervisor.value && t.supervisor !== filterSupervisor.value) return false
    if (filterCoordenador.value && t.coordenador !== filterCoordenador.value) return false
    if (filterGerencia.value && t.gerencia !== filterGerencia.value) return false
    if (q && !t.prefixo?.toLowerCase().includes(q) && !t.nome?.toLowerCase().includes(q) &&
        !t.supervisor?.toLowerCase().includes(q) &&
        !t.activeMembers.some(m => m.toLowerCase().includes(q)) &&
        !t.servicoColabs.some(m => m.toLowerCase().includes(q))) return false
    return true
  })
})

// ── KPI counts ────────────────────────────────────────
const totalEquipes    = computed(() => filteredTeams.value.length)
const countEmTurno    = computed(() => filteredTeams.value.filter(t => t.status === 'em_turno').length)
const countEncerrado  = computed(() => filteredTeams.value.filter(t => t.status === 'encerrado').length)
const countSemTurno   = computed(() => filteredTeams.value.filter(t => t.status === 'sem_turno').length)
const countAbriu      = computed(() => countEmTurno.value + countEncerrado.value)
const countJustificado = computed(() => filteredTeams.value.filter(t => t.status === 'justificado').length)
const taxaAbertura    = computed(() => pctAbertura(countAbriu.value, totalEquipes.value, countJustificado.value))
const countSemAtividade = computed(() => filteredTeams.value.filter(t => t.status === 'em_turno' && t.servicosCount === 0).length)

// ── Agrupamento Gerência → Coordenador ───────────────
const groupedTeams = computed(() => {
  const gerMap = {}
  for (const t of filteredTeams.value) {
    const ger = t.gerencia || ''
    const coord = t.coordenador || ''
    if (!gerMap[ger]) gerMap[ger] = { gerencia: ger, coordenadores: {}, total: 0, emTurno: 0, encerrado: 0, semTurno: 0, justificado: 0 }
    if (!gerMap[ger].coordenadores[coord]) gerMap[ger].coordenadores[coord] = { coordenador: coord, teams: [] }
    gerMap[ger].coordenadores[coord].teams.push(t)
    gerMap[ger].total++
    if (t.status === 'em_turno')  gerMap[ger].emTurno++
    if (t.status === 'encerrado') gerMap[ger].encerrado++
    if (t.status === 'sem_turno') gerMap[ger].semTurno++
    if (t.status === 'justificado') gerMap[ger].justificado++
  }
  return Object.values(gerMap)
    .sort((a, b) => a.gerencia.localeCompare(b.gerencia))
    .map(g => ({
      ...g,
      coordenadores: Object.values(g.coordenadores).sort((a, b) => a.coordenador.localeCompare(b.coordenador))
    }))
})

// ── Compartilhar: agrupamento para preview ─────────────
const shareTeamsEnriched = computed(() => {
  const activeMap = {}
  for (const s of shareActiveSessions.value) {
    if (!activeMap[s.team_id]) activeMap[s.team_id] = []
    activeMap[s.team_id].push(s.colaborador)
  }
  const svcMap = {}
  for (const svc of shareServicesDay.value) {
    if (!svcMap[svc.team_id]) svcMap[svc.team_id] = 0
    svcMap[svc.team_id]++
  }
  return activeTeams.value.map(team => {
    const isActive   = (activeMap[team.id] || []).length > 0
    const hadActivity = (svcMap[team.id] || 0) > 0
    let status
    if (isActive) status = 'em_turno'
    else if (hadActivity) status = 'encerrado'
    else if (shareJustificadas.value[team.id]) status = 'justificado'
    else status = 'sem_turno'
    return { ...team, status }
  })
})

const shareTeamsFiltered = computed(() => {
  const sf = shareStatusFilter.value
  if (sf === 'abriu')     return shareTeamsEnriched.value.filter(t => abriuTurno(t.status))
  if (sf === 'sem_turno') return shareTeamsEnriched.value.filter(t => t.status === 'sem_turno')
  return shareTeamsEnriched.value
})

const shareGroups = computed(() => {
  const key = shareGroupBy.value
  const map = {}
  for (const t of shareTeamsFiltered.value) {
    const grpKey = t[key] || `Sem ${key}`
    if (!map[grpKey]) map[grpKey] = { label: grpKey, teams: [], abriu: 0, nao: 0, just: 0 }
    map[grpKey].teams.push(t)
    if (abriuTurno(t.status)) map[grpKey].abriu++
    else if (t.status === 'justificado') map[grpKey].just++
    else map[grpKey].nao++
  }
  return Object.values(map).sort((a, b) => a.label.localeCompare(b.label))
})

const shareTotalEquipes  = computed(() => shareTeamsEnriched.value.length)
const shareCountAbriu    = computed(() => shareTeamsEnriched.value.filter(t => abriuTurno(t.status)).length)
const shareCountSemTurno = computed(() => shareTeamsEnriched.value.filter(t => t.status === 'sem_turno').length)
const shareCountJust     = computed(() => shareTeamsEnriched.value.filter(t => t.status === 'justificado').length)
const sharePct           = computed(() => pctAbertura(shareCountAbriu.value, shareTotalEquipes.value, shareCountJust.value))

async function downloadGroupQuick (label, teams) {
  generating.value = true
  try {
    const abriramTeams = teams.filter(t => abriuTurno(t.status))
    const naoTeams     = teams.filter(t => t.status === 'sem_turno')
    const justTeams    = teams.filter(t => t.status === 'justificado')
    const showAbriu    = abriramTeams.length > 0
    const showNao      = naoTeams.length > 0
    const showJust     = justTeams.length > 0

    const dateStr = acumuladoMode.value
      ? (acumFrom.value && acumTo.value ? `${formatDateBR(acumFrom.value)} a ${formatDateBR(acumTo.value)}` : 'Acumulado Geral')
      : formatDateBR(filterDate.value || todayStr())

    const W = 1080, PAD = 32, SEC_H = 52, ROW_H = 38, PROC_H = 30
    const statsH = 90

    // Sub-group by processo
    const PROCS = ['GERE', 'GOMAN', 'GSTC']
    const mkProcGroups = (ts) => {
      const map = {}
      for (const t of ts) { const p = t.processo || 'Outros'; if (!map[p]) map[p] = []; map[p].push(t) }
      return PROCS.filter(p => map[p]?.length).map(p => ({ proc: p, teams: map[p] }))
        .concat(map['Outros']?.length ? [{ proc: 'Outros', teams: map['Outros'] }] : [])
    }
    const abriramGroups = mkProcGroups(abriramTeams)
    const naoGroups     = mkProcGroups(naoTeams)
    const justGroups    = mkProcGroups(justTeams)
    const procH = (groups) => groups.length * PROC_H
    const secRows = (n, nProc) => SEC_H + (n > 0 ? n * ROW_H + nProc * PROC_H : ROW_H) + 16

    const H = 240 + statsH + 16
      + (showAbriu ? secRows(abriramTeams.length, abriramGroups.length) : 0)
      + (showNao   ? secRows(naoTeams.length,     naoGroups.length)     : 0)
      + (showJust  ? secRows(justTeams.length,    justGroups.length)    : 0)
      + 60

    const canvas = document.createElement('canvas')
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')

    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#111827')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)

    // Header
    ctx.fillStyle = '#1e293b'; roundRect(ctx, PAD, 28, W - PAD * 2, 68, 14); ctx.fill()
    ctx.font = 'bold 22px Arial'; ctx.fillStyle = '#f97316'; ctx.fillText('SIDI-E', PAD + 28, 72)
    ctx.font = 'bold 16px Arial'; ctx.fillStyle = '#94a3b8'; ctx.fillText('CGB ENERGIA', PAD + 96, 72)
    ctx.font = '14px Arial'; ctx.fillStyle = '#64748b'; ctx.textAlign = 'right'; ctx.fillText(dateStr, W - PAD - 28, 72); ctx.textAlign = 'left'

    ctx.font = 'bold 30px Arial'; ctx.fillStyle = '#f1f5f9'; ctx.textAlign = 'center'; ctx.fillText('CONTROLE DE TURNOS', W / 2, 138)
    ctx.font = 'bold 20px Arial'; ctx.fillStyle = '#f97316'; ctx.fillText(label, W / 2, 165); ctx.textAlign = 'left'

    // Stats cards (1 when filtered, 3 when both)
    const statsY = 184
    const cards = [
      showAbriu && ['#22c55e', abriramTeams.length, 'Abriram Turno'],
      showNao   && ['#ef4444', naoTeams.length, 'Não Abriram'],
      showJust  && ['#14b8a6', justTeams.length, 'Justificadas']
    ].filter(Boolean)
    if (cards.length > 1) cards.unshift(['#94a3b8', teams.length, 'Total'])
    const statW = cards.length === 1 ? 300 : cards.length === 2 ? 260 : 210
    const startX = (W - cards.length * statW + 10) / 2
    cards.forEach(([color, val, lbl], i) => {
      const sx = startX + i * statW
      ctx.fillStyle = '#1e293b'; roundRect(ctx, sx, statsY, statW - 10, 68, 10); ctx.fill()
      ctx.font = 'bold 34px Arial'; ctx.fillStyle = color; ctx.textAlign = 'center'
      ctx.fillText(val, sx + (statW - 10) / 2, statsY + 40)
      ctx.font = '12px Arial'; ctx.fillStyle = '#64748b'; ctx.fillText(lbl, sx + (statW - 10) / 2, statsY + 58)
    })
    ctx.textAlign = 'left'

    let y = statsY + statsH + 16

    const drawRow = (t) => {
      const st = exportStyle(t.status)
      ctx.fillStyle = st.bg
      roundRect(ctx, PAD + 8, y, W - PAD * 2 - 16, ROW_H - 4, 8); ctx.fill()
      ctx.beginPath(); ctx.arc(PAD + 30, y + (ROW_H - 4) / 2, 5, 0, Math.PI * 2); ctx.fillStyle = st.color; ctx.fill()
      ctx.font = 'bold 13px Arial'; ctx.fillStyle = '#e2e8f0'; ctx.fillText(t.prefixo || '', PAD + 46, y + 25)
      const maxW = W - PAD * 2 - 180; ctx.font = '12px Arial'; ctx.fillStyle = '#94a3b8'
      let nome = t.nome || ''
      while (nome.length > 0 && ctx.measureText(nome).width > maxW) nome = nome.slice(0, -1)
      if (nome !== (t.nome || '')) nome += '…'
      ctx.fillText(nome, PAD + 160, y + 25)
      ctx.font = 'bold 12px Arial'; ctx.fillStyle = st.color; ctx.textAlign = 'right'
      ctx.fillText(st.label, W - PAD - 20, y + 25); ctx.textAlign = 'left'; y += ROW_H
    }

    const drawSec = (title, ts, color, bg2, procGroups) => {
      ctx.fillStyle = bg2; roundRect(ctx, PAD, y, W - PAD * 2, SEC_H, 12); ctx.fill()
      ctx.font = 'bold 17px Arial'; ctx.fillStyle = color; ctx.fillText(title, PAD + 20, y + SEC_H / 2 + 7); y += SEC_H + 6
      if (!ts.length) { ctx.font = '14px Arial'; ctx.fillStyle = '#475569'; ctx.textAlign = 'center'; ctx.fillText('Nenhuma equipe', W / 2, y + 20); ctx.textAlign = 'left'; y += ROW_H }
      else { for (const g of procGroups) { ctx.font = 'bold 11px Arial'; ctx.fillStyle = '#f97316'; ctx.fillText(`▸  ${g.proc}  (${g.teams.length})`, PAD + 16, y + 20); ctx.fillStyle = '#334155'; ctx.fillRect(PAD + 16 + ctx.measureText(`▸  ${g.proc}  (${g.teams.length})`).width + 8, y + 14, W - PAD * 2 - 160, 1); y += PROC_H; for (const t of g.teams) drawRow(t) } }
      y += 16
    }

    if (showAbriu) drawSec(`✓  ABRIRAM TURNO  (${abriramTeams.length})`, abriramTeams, '#22c55e', 'rgba(34,197,94,0.13)', abriramGroups)
    if (showNao)   drawSec(`✗  NÃO ABRIRAM  (${naoTeams.length})`,     naoTeams,     '#ef4444', 'rgba(239,68,68,0.11)', naoGroups)
    if (showJust)  drawSec(`JUSTIFICADAS  (${justTeams.length})`,      justTeams,    '#14b8a6', 'rgba(20,184,166,0.12)', justGroups)

    ctx.fillStyle = '#334155'; ctx.fillRect(PAD, H - 46, W - PAD * 2, 1)
    ctx.font = '13px Arial'; ctx.fillStyle = '#475569'; ctx.textAlign = 'center'; ctx.fillText('Gerado por SIDI-E · CGB ENERGIA', W / 2, H - 16); ctx.textAlign = 'left'

    const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_')
    const link = document.createElement('a')
    link.download = `turnos-${filterDate.value || todayStr()}-coord-${safeLabel}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    $q.notify({ type: 'positive', message: `Imagem de ${label} gerada!` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro: ' + e.message })
  } finally {
    generating.value = false
  }
}

async function downloadImage () {
  generating.value = true
  try {
    const groups = shareGroups.value
    const date   = shareDate.value
    const W      = 1080
    const PAD    = 32
    const SEC_H  = 52
    const ROW_H  = 38

    for (let gi = 0; gi < groups.length; gi++) {
      const grp         = groups[gi]
      const abriramTeams = grp.teams.filter(t => abriuTurno(t.status))
      const naoTeams     = grp.teams.filter(t => t.status === 'sem_turno')
      const justTeams    = grp.teams.filter(t => t.status === 'justificado')

      // Which sections to draw (skip empty ones)
      const showAbriu = abriramTeams.length > 0
      const showNao   = naoTeams.length   > 0
      const showJust  = justTeams.length  > 0

      // Um card por tipo presente, mais o total quando houver mais de um
      const statsCards = [
        showAbriu && ['#22c55e', grp.abriu, 'Abriram Turno'],
        showNao   && ['#ef4444', grp.nao,   'Não Abriram'],
        showJust  && ['#14b8a6', grp.just,  'Justificadas']
      ].filter(Boolean)
      if (statsCards.length > 1) statsCards.unshift(['#94a3b8', grp.teams.length, 'Total'])

      // Sub-agrupa por processo quando o agrupamento principal não é processo
      const PROC_H    = 30
      const byProcesso = shareGroupBy.value !== 'processo'
      const procGroups = (teams) => {
        if (!byProcesso) return null
        const PROCS = ['GERE', 'GOMAN', 'GSTC']
        const map = {}
        for (const t of teams) {
          const p = t.processo || 'Outros'
          if (!map[p]) map[p] = []
          map[p].push(t)
        }
        return PROCS.filter(p => map[p]?.length).map(p => ({ proc: p, teams: map[p] }))
          .concat(map['Outros']?.length ? [{ proc: 'Outros', teams: map['Outros'] }] : [])
      }
      const abriramGroups = procGroups(abriramTeams)
      const naoGroups     = procGroups(naoTeams)
      const justGroups    = procGroups(justTeams)
      const procHeadersCount = (groups) => groups ? groups.length : 0

      // Calculate canvas height dynamically
      const statsH   = 90
      const secRows  = (n, nProc) => SEC_H + (n > 0 ? n * ROW_H + nProc * PROC_H : ROW_H) + 16
      const H = 240 + statsH + 16
        + (showAbriu ? secRows(abriramTeams.length, procHeadersCount(abriramGroups)) : 0)
        + (showNao   ? secRows(naoTeams.length,     procHeadersCount(naoGroups))     : 0)
        + (showJust  ? secRows(justTeams.length,    procHeadersCount(justGroups))    : 0)
        + 60

      const canvas = document.createElement('canvas')
      canvas.width  = W
      canvas.height = H
      const ctx = canvas.getContext('2d')

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, H)
      bg.addColorStop(0, '#0f172a')
      bg.addColorStop(1, '#111827')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)

      // Header bar
      ctx.fillStyle = '#1e293b'
      roundRect(ctx, PAD, 28, W - PAD * 2, 68, 14)
      ctx.fill()
      ctx.font = 'bold 22px Arial'
      ctx.fillStyle = '#f97316'
      ctx.fillText('SIDI-E', PAD + 28, 72)
      ctx.font = 'bold 16px Arial'
      ctx.fillStyle = '#94a3b8'
      ctx.fillText('CGB ENERGIA', PAD + 96, 72)
      ctx.font = '14px Arial'
      ctx.fillStyle = '#64748b'
      ctx.textAlign = 'right'
      ctx.fillText(date, W - PAD - 28, 72)
      ctx.textAlign = 'left'

      // Title
      ctx.font = 'bold 30px Arial'
      ctx.fillStyle = '#f1f5f9'
      ctx.textAlign = 'center'
      ctx.fillText('CONTROLE DE TURNOS', W / 2, 138)

      // Group label
      ctx.font = 'bold 20px Arial'
      ctx.fillStyle = '#f97316'
      ctx.fillText(grp.label, W / 2, 165)
      ctx.textAlign = 'left'

      // Stats row (dynamic: 2 or 3 cards)
      const statsY  = 184
      const nCards  = statsCards.length
      const statW   = nCards === 2 ? 260 : 210
      const totalW  = nCards * statW - (nCards > 1 ? 10 : 0)
      const startX  = (W - totalW) / 2
      statsCards.forEach(([color, val, lbl], i) => {
        const sx = startX + i * statW
        ctx.fillStyle = '#1e293b'
        roundRect(ctx, sx, statsY, statW - 10, 68, 10)
        ctx.fill()
        ctx.font = 'bold 34px Arial'
        ctx.fillStyle = color
        ctx.textAlign = 'center'
        ctx.fillText(val, sx + (statW - 10) / 2, statsY + 40)
        ctx.font = '12px Arial'
        ctx.fillStyle = '#64748b'
        ctx.fillText(lbl, sx + (statW - 10) / 2, statsY + 58)
      })
      ctx.textAlign = 'left'

      let y = statsY + statsH + 16

      const drawTeamRow = (t) => {
        const st = exportStyle(t.status)
        ctx.fillStyle = st.bg
        roundRect(ctx, PAD + 8, y, W - PAD * 2 - 16, ROW_H - 4, 8)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(PAD + 30, y + (ROW_H - 4) / 2, 5, 0, Math.PI * 2)
        ctx.fillStyle = st.color
        ctx.fill()
        ctx.font = 'bold 13px Arial'
        ctx.fillStyle = '#e2e8f0'
        ctx.fillText(t.prefixo || '', PAD + 46, y + 25)
        const maxW = W - PAD * 2 - 180
        ctx.font = '12px Arial'
        ctx.fillStyle = '#94a3b8'
        let nome = t.nome || ''
        while (nome.length > 0 && ctx.measureText(nome).width > maxW) nome = nome.slice(0, -1)
        if (nome !== (t.nome || '')) nome += '…'
        ctx.fillText(nome, PAD + 160, y + 25)
        ctx.font = 'bold 12px Arial'
        ctx.fillStyle = st.color
        ctx.textAlign = 'right'
        ctx.fillText(st.label, W - PAD - 20, y + 25)
        ctx.textAlign = 'left'
        y += ROW_H
      }

      // Section drawer (modifies y via closure)
      const drawSection = (title, teams, accentColor, accentBg, groups) => {
        // Section header
        ctx.fillStyle = accentBg
        roundRect(ctx, PAD, y, W - PAD * 2, SEC_H, 12)
        ctx.fill()
        ctx.font = 'bold 17px Arial'
        ctx.fillStyle = accentColor
        ctx.fillText(title, PAD + 20, y + SEC_H / 2 + 7)
        y += SEC_H + 6

        if (teams.length === 0) {
          ctx.font = '14px Arial'
          ctx.fillStyle = '#475569'
          ctx.textAlign = 'center'
          ctx.fillText('Nenhuma equipe', W / 2, y + 20)
          ctx.textAlign = 'left'
          y += ROW_H
        } else if (groups) {
          // Sub-agrupado por processo
          for (const g of groups) {
            // Processo sub-header
            ctx.font = 'bold 11px Arial'
            ctx.fillStyle = '#f97316'
            ctx.fillText(`▸  ${g.proc}  (${g.teams.length})`, PAD + 16, y + 20)
            ctx.fillStyle = '#334155'
            ctx.fillRect(PAD + 16 + ctx.measureText(`▸  ${g.proc}  (${g.teams.length})`).width + 8, y + 14, W - PAD * 2 - 160, 1)
            y += PROC_H
            for (const t of g.teams) drawTeamRow(t)
          }
        } else {
          for (const t of teams) drawTeamRow(t)
        }
        y += 16
      }

      if (showAbriu) {
        drawSection(
          `✓  ABRIRAM TURNO  (${abriramTeams.length})`,
          abriramTeams, '#22c55e', 'rgba(34,197,94,0.13)', abriramGroups
        )
      }
      if (showNao) {
        drawSection(
          `✗  NÃO ABRIRAM  (${naoTeams.length})`,
          naoTeams, '#ef4444', 'rgba(239,68,68,0.11)', naoGroups
        )
      }
      if (showJust) {
        drawSection(
          `JUSTIFICADAS  (${justTeams.length})`,
          justTeams, '#14b8a6', 'rgba(20,184,166,0.12)', justGroups
        )
      }

      // Footer
      ctx.fillStyle = '#334155'
      ctx.fillRect(PAD, H - 46, W - PAD * 2, 1)
      ctx.font = '13px Arial'
      ctx.fillStyle = '#475569'
      ctx.textAlign = 'center'
      ctx.fillText('Gerado por SIDI-E · CGB ENERGIA', W / 2, H - 16)
      ctx.textAlign = 'left'

      // Download this group's image
      const safeLabel = grp.label.replace(/[^a-zA-Z0-9_-]/g, '_')
      const link = document.createElement('a')
      link.download = `turnos-${shareFrom.value || todayStr()}${shareIsRange.value ? '_a_' + shareTo.value : ''}-${shareGroupBy.value}-${safeLabel}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()

      if (gi < groups.length - 1) {
        await new Promise(res => setTimeout(res, 400))
      }
    }

    $q.notify({ type: 'positive', message: `${groups.length} imagem(ns) gerada(s) com sucesso!` })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao gerar imagem: ' + e.message })
  } finally {
    generating.value = false
  }
}

async function downloadDonutChart () {
  generating.value = true
  showDonutPeriod.value = false
  try {
    const W   = 1080
    const PAD = 40

    // Resolve period → set of team_ids that opened shift
    let abriuSet
    let periodLabel

    if (donutPeriod.value === 'date') {
      const sessionSet  = new Set(activeSessions.value.map(s => s.team_id))
      const activitySet = new Set(servicesDay.value.map(s => s.team_id))
      abriuSet    = new Set([...sessionSet, ...activitySet])
      periodLabel = formatDateBR(filterDate.value || todayStr())
    } else if (donutPeriod.value === 'range') {
      const from = donutDateFrom.value || todayStr()
      const to   = donutDateTo.value   || todayStr()
      const { data, error } = await supabase.rpc('get_teams_with_services', {
        date_from: inicioDiaBrasilia(from),
        date_to:   fimDiaBrasilia(to)
      })
      if (error) throw error
      abriuSet    = new Set((data || []).map(s => s.team_id))
      periodLabel = `${formatDateBR(from)} a ${formatDateBR(to)}`
    } else {
      const { data, error } = await supabase.rpc('get_teams_with_services', {
        date_from: null,
        date_to:   null
      })
      if (error) throw error
      abriuSet    = new Set((data || []).map(s => s.team_id))
      periodLabel = 'Acumulado Geral'
    }

    const PROCESSOS = ['GERE', 'GOMAN', 'GSTC']
    const justDia = donutPeriod.value === 'date' ? justificativas.value : {}
    const procData = PROCESSOS.map(proc => {
      const ts    = activeTeams.value.filter(t => t.processo === proc)
      const abriu = ts.filter(t => abriuSet.has(t.id)).length
      const just  = ts.filter(t => !abriuSet.has(t.id) && justDia[t.id]).length
      return { label: proc, total: ts.length, abriu, just, nao: ts.length - abriu - just, pct: pctAbertura(abriu, ts.length, just) }
    })

    const date = periodLabel

    const DONUT_R  = 110   // outer radius
    const RING_W   = 28    // stroke width
    const BLOCK_H  = 400   // height per process block
    const H = 220 + PROCESSOS.length * BLOCK_H + 60

    const canvas = document.createElement('canvas')
    canvas.width  = W
    canvas.height = H
    const ctx = canvas.getContext('2d')

    // Background
    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#0f172a')
    bg.addColorStop(1, '#111827')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    // Header bar
    ctx.fillStyle = '#1e293b'
    roundRect(ctx, PAD, 28, W - PAD * 2, 68, 14)
    ctx.fill()
    ctx.font = 'bold 22px Arial'
    ctx.fillStyle = '#f97316'
    ctx.fillText('SIDI-E', PAD + 28, 72)
    ctx.font = 'bold 16px Arial'
    ctx.fillStyle = '#94a3b8'
    ctx.fillText('CGB ENERGIA', PAD + 96, 72)
    ctx.font = '14px Arial'
    ctx.fillStyle = '#64748b'
    ctx.textAlign = 'right'
    ctx.fillText(date, W - PAD - 28, 72)
    ctx.textAlign = 'left'

    // Title
    ctx.font = 'bold 30px Arial'
    ctx.fillStyle = '#f1f5f9'
    ctx.textAlign = 'center'
    ctx.fillText('CONTROLE DE TURNOS', W / 2, 138)
    ctx.font = '16px Arial'
    ctx.fillStyle = '#94a3b8'
    ctx.fillText(`Visão por Processo · ${periodLabel}`, W / 2, 164)
    ctx.textAlign = 'left'

    let blockY = 204

    for (let pi = 0; pi < procData.length; pi++) {
      const p  = procData[pi]
      const cx = W / 2
      const cy = blockY + 38 + DONUT_R

      // Process label
      ctx.font = 'bold 26px Arial'
      ctx.fillStyle = '#f97316'
      ctx.textAlign = 'center'
      ctx.fillText(p.label, cx, blockY + 28)
      ctx.textAlign = 'left'

      // Background ring
      ctx.beginPath()
      ctx.arc(cx, cy, DONUT_R - RING_W / 2, 0, Math.PI * 2)
      ctx.strokeStyle = '#1e293b'
      ctx.lineWidth = RING_W
      ctx.lineCap = 'butt'
      ctx.stroke()

      // Red track (not opened)
      ctx.beginPath()
      ctx.arc(cx, cy, DONUT_R - RING_W / 2, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(239,68,68,0.22)'
      ctx.lineWidth = RING_W
      ctx.lineCap = 'butt'
      ctx.stroke()

      // Green arc (opened)
      if (p.abriu > 0) {
        const endAngle = -Math.PI / 2 + 2 * Math.PI * (p.abriu / (p.total - p.just))
        ctx.beginPath()
        ctx.arc(cx, cy, DONUT_R - RING_W / 2, -Math.PI / 2, endAngle)
        ctx.strokeStyle = '#22c55e'
        ctx.lineWidth = RING_W
        ctx.lineCap = 'round'
        ctx.shadowColor = '#22c55e'
        ctx.shadowBlur = 18
        ctx.stroke()
        ctx.shadowBlur = 0
      }

      // Center text: percentage
      ctx.textAlign = 'center'
      ctx.font = `bold 54px Arial`
      ctx.fillStyle = '#f1f5f9'
      ctx.fillText(pctTexto(p.pct), cx, cy + 16)
      ctx.font = '14px Arial'
      ctx.fillStyle = '#64748b'
      ctx.fillText('abriram turno', cx, cy + 36)
      ctx.textAlign = 'left'

      // Stat cards row below donut
      const cardsY = cy + DONUT_R + 22
      const cards = [
        { val: p.total, lbl: 'Total de Equipes', color: '#94a3b8' },
        { val: p.abriu, lbl: 'Abriram Turno',    color: '#22c55e' },
        { val: p.nao,   lbl: 'Não Abriram',       color: '#ef4444' }
      ]
      if (p.just) cards.push({ val: p.just, lbl: 'Justificadas', color: '#14b8a6' })
      const cardW  = (W - PAD * 2 - 12 * (cards.length - 1)) / cards.length
      cards.forEach((s, i) => {
        const cx2 = PAD + i * (cardW + 12)
        ctx.fillStyle = '#1e293b'
        roundRect(ctx, cx2, cardsY, cardW, 74, 12)
        ctx.fill()
        ctx.font = 'bold 36px Arial'
        ctx.fillStyle = s.color
        ctx.textAlign = 'center'
        ctx.fillText(s.val, cx2 + cardW / 2, cardsY + 44)
        ctx.font = '12px Arial'
        ctx.fillStyle = '#64748b'
        ctx.fillText(s.lbl, cx2 + cardW / 2, cardsY + 62)
        ctx.textAlign = 'left'
      })

      // Separator (not after last)
      if (pi < procData.length - 1) {
        const sepY = cardsY + 74 + 20
        ctx.fillStyle = '#1e293b'
        ctx.fillRect(PAD, sepY, W - PAD * 2, 1)
      }

      blockY += BLOCK_H
    }

    // Footer
    ctx.fillStyle = '#334155'
    ctx.fillRect(PAD, H - 46, W - PAD * 2, 1)
    ctx.font = '13px Arial'
    ctx.fillStyle = '#475569'
    ctx.textAlign = 'center'
    ctx.fillText('Gerado por SIDI-E · CGB ENERGIA', W / 2, H - 16)
    ctx.textAlign = 'left'

    const link = document.createElement('a')
    link.download = `turnos-${filterDate.value || todayStr()}-grafico-processos.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    $q.notify({ type: 'positive', message: 'Gráfico gerado com sucesso!' })
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao gerar gráfico: ' + e.message })
  } finally {
    generating.value = false
  }
}

function roundRect (ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

// ── Carregamento ──────────────────────────────────────
async function loadAcumulado (from = null, to = null) {
  loading.value = true
  try {
    const { data, error } = await supabase.rpc('get_teams_with_services', {
      date_from: from ? inicioDiaBrasilia(from) : null,
      date_to:   to   ? fimDiaBrasilia(to) : null
    })
    if (error) throw error
    acumuladoSet.value   = new Set((data || []).map(r => r.team_id))
    acumuladoMode.value  = true
    activeSessions.value = []
    servicesDay.value    = []
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao carregar acumulado: ' + e.message })
  } finally {
    loading.value = false
  }
}

async function onDateChange (val) {
  if (!val) {
    acumFrom.value = null
    acumTo.value   = null
    await loadAcumulado()
    return
  }
  acumuladoMode.value = false
  acumuladoSet.value  = new Set()
  load()
}

async function onAcumRangeChange () {
  await loadAcumulado(acumFrom.value || null, acumTo.value || null)
}

async function load () {
  loading.value = true
  try {
    const date = filterDate.value || todayStr()
    const start = inicioDiaBrasilia(date)
    const end   = fimDiaBrasilia(date)

    const [sess, svc] = await Promise.all([
      fetchAllRows(sessionsOfDay(date)),
      fetchAllRows(servicesQuery(start, end))
    ])

    activeSessions.value = sess
    servicesDay.value    = svc
    await loadJustificativas(date)
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro ao carregar turnos: ' + e.message })
  } finally {
    loading.value = false
  }
}

// ── Ranking por Dia ───────────────────────────────────
const showRanking    = ref(false)
const rankingFrom    = ref('')
const rankingTo      = ref('')
const rankingLoading = ref(false)
const rankingRows    = ref([])
const rankingOrder   = ref('asc')
const rankingUteis   = ref(true)
const rankingLogStart = ref(null)

const rankColor = pct => pct < 50 ? '#ef4444' : pct < 80 ? '#f59e0b' : '#22c55e'

function openRanking () {
  // padrão: últimos 30 dias
  const to   = new Date()
  const from = new Date(); from.setDate(from.getDate() - 29)
  rankingTo.value   = to.toISOString().slice(0, 10)
  rankingFrom.value = from.toISOString().slice(0, 10)
  showRanking.value = true
  loadRanking()
}

async function loadRanking () {
  if (!rankingFrom.value || !rankingTo.value) return
  rankingLoading.value = true
  rankingRows.value    = []
  try {
    const start = inicioDiaBrasilia(rankingFrom.value)
    const end   = fimDiaBrasilia(rankingTo.value)

    const porDia = (tabela) => () => supabase.from(tabela).select('team_id, data')
      .gte('data', rankingFrom.value).lte('data', rankingTo.value).order('data').order('team_id')
    const [svc, sess, log, just, firstLog] = await Promise.all([
      fetchAllRows(servicesQuery(start, end)),
      fetchAllRows(sessionsQuery),
      fetchAllRows(porDia('turnos_aberturas')),
      fetchAllRows(porDia('turnos_justificativas')),
      supabase.from('turnos_aberturas').select('data').order('data').limit(1)
    ])
    if (firstLog.error) throw firstLog.error
    rankingLogStart.value = firstLog.data?.[0]?.data || null

    const activeIds = new Set(activeTeams.value.map(t => t.id))
    const opened = {}, served = {}, justified = {}
    const add = (map, d, tid) => {
      if (!d || !activeIds.has(tid)) return
      ;(map[d] ??= new Set()).add(tid)
    }
    // Mesmo critério do painel: dia do created_at no fuso de Brasília (UTC-3)
    for (const row of svc) {
      const d = new Date(new Date(row.created_at).getTime() - 3 * 3600e3).toISOString().slice(0, 10)
      add(served, d, row.team_id)
      add(opened, d, row.team_id)
    }
    for (const r of log) add(opened, r.data, r.team_id)
    for (const r of just) add(justified, r.data, r.team_id)
    for (const s of sess) {
      if (s.data >= rankingFrom.value && s.data <= rankingTo.value) add(opened, s.data, s.team_id)
    }

    const total = activeTeams.value.length
    const rows  = []
    const cur   = new Date(rankingFrom.value + 'T12:00:00Z')
    const toD   = new Date(rankingTo.value + 'T12:00:00Z')
    while (cur <= toD) {
      const dow = cur.getUTCDay()
      if (!rankingUteis.value || (dow !== 0 && dow !== 6)) {
        const iso = cur.toISOString().slice(0, 10)
        const abriram    = opened[iso]?.size || 0
        const comServico = served[iso]?.size || 0
        // Justificativa só vale para quem de fato não abriu o turno
        const justificadas = [...(justified[iso] || [])].filter(id => !opened[iso]?.has(id)).length
        const pctOf = n => pctAbertura(n, total, justificadas) ?? 0
        // Antes do histórico de aberturas existir, abrir sem registrar serviço não deixava rastro
        const temHistorico = rankingLogStart.value && iso >= rankingLogStart.value
        rows.push({
          data: iso, abriram, comServico, justificadas, total,
          semAtividade: temHistorico ? abriram - comServico : null,
          idleIds: temHistorico ? [...(opened[iso] || [])].filter(id => !served[iso]?.has(id)) : [],
          pct: pctOf(abriram), pctServ: pctOf(comServico)
        })
      }
      cur.setUTCDate(cur.getUTCDate() + 1)
    }

    rankingRows.value = sortByOrder(rows)
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Erro: ' + e.message })
  } finally {
    rankingLoading.value = false
  }
}

const showIdle  = ref(false)
const idleDate  = ref('')
const idleTeams = ref([])

function openIdleTeams (row) {
  if (row.semAtividade == null) {
    $q.notify({ type: 'info', message: 'Não há histórico de abertura de turno para essa data.' })
    return
  }
  if (!row.semAtividade) {
    $q.notify({ type: 'info', message: 'Nenhuma equipe ficou sem atividade nesse dia.' })
    return
  }
  const ids = new Set(row.idleIds)
  idleDate.value  = row.data
  idleTeams.value = activeTeams.value
    .filter(t => ids.has(t.id))
    .sort((a, b) => a.prefixo.localeCompare(b.prefixo))
  showIdle.value = true
}

function sortByOrder (rows) {
  if (rankingOrder.value === 'data') return [...rows].sort((a, b) => a.data.localeCompare(b.data))
  return [...rows].sort((a, b) => rankingOrder.value === 'asc' ? a.pct - b.pct : b.pct - a.pct)
}

function sortRanking () {
  rankingRows.value = sortByOrder(rankingRows.value)
}

function formatTime (iso) {
  if (!iso) return null
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

onMounted(async () => {
  await Promise.all([teamsStore.fetchTeams(), load()])
  // Atualiza automaticamente a cada 60s para manter o tempo real
  refreshInterval = setInterval(() => {
    if (isToday.value) load()
  }, 60000)
})

onUnmounted(() => {
  if (refreshInterval) clearInterval(refreshInterval)
})
</script>

<style scoped>
.turnos-page {
  max-width: 1400px;
  margin: 0 auto;
  min-height: 100vh;
  background:
    radial-gradient(ellipse 70% 35% at 50% 0%, color-mix(in oklab, var(--primary) 7%, transparent) 0%, transparent 60%),
    var(--background);
}

/* ── Filtros ─────────────────────────────────────────── */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

/* ── KPI cards ──────────────────────────────────────── */
.kpi-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 14px;
}

.kpi-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--card);
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
  user-select: none;
}
.kpi-card:hover {
  border-color: color-mix(in oklab, var(--primary) 40%, transparent);
}
.kpi-card--active {
  border-color: var(--primary) !important;
  box-shadow: 0 0 0 2px color-mix(in oklab, var(--primary) 25%, transparent);
}

.kpi-icon {
  width: 42px; height: 42px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.kpi-icon--neutral { background: rgba(255,255,255,0.08); color: var(--muted-fg); }
.kpi-icon--green   { background: rgba(34,197,94,0.18);  color: #22c55e; }
.kpi-icon--teal    { background: rgba(20,184,166,0.18); color: #14b8a6; }
.kpi-icon--amber   { background: rgba(245,158,11,0.18); color: #f59e0b; }
.kpi-icon--red     { background: rgba(239,68,68,0.18);  color: #ef4444; }
.kpi-icon--teal    { background: rgba(20,184,166,0.18); color: #14b8a6; }
.kpi-icon--orange  { background: rgba(249,115,22,0.18); color: #f97316; }

.kpi-value {
  font-size: 1.85rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--fg);
}
.kpi-label {
  font-size: 0.72rem;
  color: var(--muted-fg);
  margin-top: 4px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.kpi-sub {
  display: flex;
  align-items: center;
  margin-top: 4px;
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
}
.kpi-sub--em  { color: #14b8a6; }
.kpi-sub--enc { color: #f59e0b; }

/* ── Grouping headers ───────────────────────────────── */
.group-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.group-header__line {
  flex: 1;
  height: 1px;
  background: var(--border);
}
.group-header__label {
  display: flex;
  align-items: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--muted-fg);
  text-transform: uppercase;
  letter-spacing: 0.07em;
  white-space: nowrap;
}
.group-mini-stats {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.mini-stat {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 0.72rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.mini-stat--green { color: #22c55e; }
.mini-stat--teal  { color: #14b8a6; }
.mini-stat--amber { color: #f59e0b; }
.mini-stat--red   { color: #ef4444; }
.mini-stat--teal  { color: #14b8a6; }

.coord-header {
  display: flex;
  align-items: center;
  padding-left: 4px;
}

/* ── Team rows ──────────────────────────────────────── */
.team-list { display: flex; flex-direction: column; gap: 8px; }

.team-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 18px 14px 0;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--card);
  overflow: hidden;
  transition: border-color 0.2s;
  position: relative;
}
.team-row:hover { border-color: color-mix(in oklab, var(--primary) 30%, transparent); }

/* Status stripe */
.team-row__stripe {
  width: 4px;
  align-self: stretch;
  flex-shrink: 0;
  border-radius: 0;
}
.stripe--em_turno  { background: #22c55e; }
.stripe--encerrado { background: #f59e0b; }
.stripe--sem_turno { background: #374151; }
.stripe--justificado { background: #14b8a6; }

/* Team badge */
.team-badge {
  flex-shrink: 0;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.team-badge--em_turno  { background: rgba(34,197,94,0.18);  color: #22c55e; }
.team-badge--encerrado { background: rgba(245,158,11,0.18); color: #f59e0b; }
.team-badge--sem_turno { background: rgba(55,65,81,0.5);    color: var(--muted-fg); }
.team-badge--justificado { background: rgba(20,184,166,0.18); color: #14b8a6; }

/* Team info */
.team-info { min-width: 0; }
.team-info__nome {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.team-info__sub {
  display: flex;
  align-items: center;
  font-size: 0.72rem;
  color: var(--muted-fg);
  margin-top: 2px;
}

/* Members */
.team-members { display: flex; align-items: center; flex-shrink: 0; }
.member-avatar {
  border: 2px solid var(--background);
  font-size: 0.6rem !important;
}
.member-more {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--border);
  color: var(--muted-fg);
  font-size: 0.6rem;
  display: flex; align-items: center; justify-content: center;
  border: 2px solid var(--background);
  margin-left: -8px;
}

/* Extra info */
.team-count, .team-time {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  white-space: nowrap;
}

.status-chip { flex-shrink: 0; }

/* ── Empty state ─────────────────────────────────────── */
.empty-state {
  text-align: center;
  padding: 64px 0;
}

/* ── Share / Donut period dialog ────────────────────── */
.donut-period-opts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.share-group-btns {
  display: flex;
  gap: 8px;
}
.share-group-btn {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--muted-fg);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.share-group-btn--active {
  background: var(--primary);
  color: var(--primary-fg);
  border-color: var(--primary);
}

/* Preview card */
.share-preview {
  background: #0f172a;
  border-radius: 14px;
  padding: 20px;
  font-family: Arial, sans-serif;
  max-height: 480px;
  overflow-y: auto;
}
.sp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #1e293b;
  border-radius: 10px;
  padding: 10px 16px;
  margin-bottom: 14px;
}
.sp-brand { display: flex; align-items: center; gap: 8px; }
.sp-logo  { font-weight: 900; font-size: 0.9rem; color: #f97316; }
.sp-company { font-size: 0.75rem; color: #64748b; font-weight: 700; }
.sp-date { font-size: 0.75rem; color: #64748b; }

.sp-title {
  text-align: center;
  font-size: 1.1rem;
  font-weight: 900;
  color: #f1f5f9;
  letter-spacing: 0.06em;
  margin-bottom: 4px;
}
.sp-context {
  text-align: center;
  font-size: 0.72rem;
  color: #94a3b8;
  margin-bottom: 14px;
}

.sp-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 12px;
}
.sp-stat {
  background: #1e293b;
  border-radius: 10px;
  padding: 12px;
  text-align: center;
}
.sp-stat__val { font-size: 1.6rem; font-weight: 900; color: #94a3b8; line-height: 1; }
.sp-stat__lbl { font-size: 0.65rem; color: #475569; margin-top: 4px; text-transform: uppercase; letter-spacing: .05em; }
.sp-stat--green .sp-stat__val { color: #22c55e; }
.sp-stat--red   .sp-stat__val { color: #ef4444; }

.sp-progress-wrap { margin-bottom: 14px; }
.sp-progress-bar {
  height: 10px;
  background: #1e293b;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 4px;
}
.sp-progress-fill { height: 100%; background: linear-gradient(90deg,#22c55e,#16a34a); border-radius: 6px; transition: width .3s; }
.sp-progress-pct { font-size: 0.7rem; color: #64748b; }

.sp-groups { display: flex; flex-direction: column; gap: 10px; }
.sp-group__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #1e293b;
  border-radius: 8px;
  padding: 8px 12px;
  margin-bottom: 4px;
}
.sp-group__name { font-size: 0.8rem; font-weight: 700; color: #e2e8f0; }
.sp-group__stats { display: flex; gap: 10px; font-size: 0.72rem; font-weight: 700; }
.sp-gs--green { color: #22c55e; }
.sp-gs--red   { color: #ef4444; }
.sp-gs--teal  { color: #14b8a6; }

.sp-team {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 6px;
  font-size: 0.72rem;
}
.sp-team__dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.sp-dot--green { background: #22c55e; }
.sp-dot--red   { background: #ef4444; }
.sp-dot--teal  { background: #14b8a6; }
.sp-team__prefix { font-weight: 700; color: #e2e8f0; min-width: 110px; }
.sp-team__status { color: #64748b; margin-left: auto; }
.sp-team--more { color: #475569; font-style: italic; }

.sp-footer {
  text-align: center;
  font-size: 0.65rem;
  color: #334155;
  margin-top: 16px;
  padding-top: 10px;
  border-top: 1px solid #1e293b;
}

/* ── Responsive ─────────────────────────────────────── */
@media (max-width: 900px) {
  .kpi-row { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 600px) {
  .kpi-row { grid-template-columns: 1fr; }
  .team-time, .team-count { display: none; }
}

/* ── Ranking por Dia ─────────────────────────────────── */
.ranking-table {
  width: 100%; border-collapse: collapse; font-size: 0.84rem;
}
.ranking-table th {
  text-align: left; font-size: 0.68rem; font-weight: 700;
  letter-spacing: 0.06em; text-transform: uppercase;
  color: var(--muted-fg); padding: 0 10px 10px; border-bottom: 1px solid var(--border);
}
.ranking-table td {
  padding: 10px; border-bottom: 1px solid color-mix(in oklab, var(--border) 50%, transparent);
  color: var(--fg);
}
.ranking-table tr:last-child td { border-bottom: none; }
.ranking-table tr.row-danger { background: rgba(239,68,68,0.04); }
.ranking-table tr.row-warn   { background: rgba(245,158,11,0.04); }
.ranking-table tr.row-ok     { background: rgba(34,197,94,0.04); }

.rank-pos  { font-weight: 700; color: var(--muted-fg); width: 32px; }
.rank-date { font-weight: 600; }
.rank-num  { text-align: center; font-variant-numeric: tabular-nums; width: 90px; }
.rank-pct  { font-weight: 700; text-align: right; font-size: 0.95rem; width: 60px; }
.ranking-table th.th-center { text-align: center; width: 90px; }
.ranking-table th.th-right  { text-align: right;  width: 60px; }
.muted     { color: var(--muted-fg); }

.rank-bar-wrap {
  position: relative; height: 8px; border-radius: 4px;
  background: color-mix(in oklab, var(--border) 60%, transparent);
  overflow: hidden;
}
.rank-bar-fill {
  position: absolute; inset: 0 auto 0 0;
  height: 100%; border-radius: 4px; transition: width 0.3s;
}
.rank-bar-fill--open { opacity: 0.35; }
.rank-idle { color: #f97316; font-weight: 700; }
.rank-row  { cursor: pointer; }
.rank-row:hover td, .rank-row:focus-visible td { background: color-mix(in oklab, var(--fg) 6%, transparent); }

.rank-legend {
  display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center;
  font-size: 0.75rem; color: var(--muted-fg); margin-bottom: 10px;
}
.rank-legend > span { display: inline-flex; align-items: center; gap: 6px; }
.rank-legend__swatch { display: inline-block; width: 18px; height: 8px; border-radius: 4px; background: #f59e0b; }
.rank-legend__swatch--open { opacity: 0.35; }
</style>
