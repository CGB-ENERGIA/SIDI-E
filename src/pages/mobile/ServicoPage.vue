<template>
  <q-page class="mobile-page q-pa-md">
    <div class="text-h6 text-weight-bold q-mb-md">
      Novo Serviço
    </div>

    <!-- Step indicator -->
    <q-stepper
      v-model="step"
      color="primary"
      animated
      alternative-labels
      class="q-mb-md shadow-0"
    >
      <q-step :name="1" title="EPI"       icon="safety_check"   :done="step > 1" />
      <q-step :name="2" title="Atividade" icon="task"           :done="step > 2" />
      <q-step :name="3" title="Fotos"     icon="photo_camera"   :done="step > 3" />
      <q-step :name="4" title="Concluir"  icon="check_circle" />
    </q-stepper>

    <!-- ── Step 1: EPI photos (2 obrigatórias) ─────────────── -->
    <div v-if="step === 1">
      <q-card flat bordered class="q-mb-md" style="border-radius: 12px;">
        <q-card-section>
          <div class="text-subtitle1 text-weight-bold q-mb-xs">
            <q-icon name="safety_check" color="primary" class="q-mr-xs" />
            Verificação de EPIs
          </div>
          <div class="text-caption text-grey-6 q-mb-md">
            Tire <strong>no mínimo 2 fotos</strong> do eletricista com todos os equipamentos de proteção.
          </div>

          <div class="flex justify-between items-center q-mb-sm">
            <span class="text-caption">Fotos tiradas:</span>
            <q-badge
              :color="epiPhotos.length >= 2 ? 'positive' : 'orange'"
              :label="epiPhotos.length >= 2 ? `${epiPhotos.length} foto(s) ✓` : `${epiPhotos.length} / 2`"
              text-color="white"
            />
          </div>

          <div class="photo-grid q-mb-md" v-if="epiPhotos.length">
            <div v-for="(photo, idx) in epiPhotos" :key="idx" class="relative-position">
              <img :src="photo.previewUrl" class="photo-thumb" />
              <q-btn
                round dense icon="close" color="negative" size="xs"
                class="absolute-top-right q-ma-xs"
                @click="removePhoto(epiPhotos, idx)"
              />
            </div>
          </div>

          <q-btn
            v-if="epiPhotos.length === 0"
            unelevated rounded color="primary" icon="camera_alt"
            label="Tirar foto do EPI" class="full-width"
            @click="openCamera('epi')"
          />
          <q-btn
            v-else-if="epiPhotos.length < 2"
            outline rounded color="primary" icon="add_a_photo"
            label="Segunda foto do EPI" class="full-width q-mb-sm"
            @click="openCamera('epi')"
          />
          <q-btn
            v-if="epiPhotos.length >= 2"
            flat rounded color="primary" icon="add_a_photo"
            label="Adicionar mais uma foto" class="full-width"
            @click="openCamera('epi')"
          />
        </q-card-section>
      </q-card>

      <!-- Escada (opcional) -->
      <q-card flat bordered class="q-mb-md" style="border-radius: 12px;">
        <q-card-section>
          <div class="text-subtitle1 text-weight-bold q-mb-xs">
            <q-icon name="stairs" color="warning" class="q-mr-xs" />
            Amarração de escada
            <q-badge color="grey-5" label="opcional" class="q-ml-sm" />
          </div>
          <div class="text-caption text-grey-6 q-mb-md">
            Se houver escada, registre a amarração com foto.
          </div>

          <div class="flex justify-between items-center q-mb-sm" v-if="escadaPhotos.length">
            <span class="text-caption">Fotos tiradas:</span>
            <q-badge color="positive" :label="`${escadaPhotos.length} foto(s) ✓`" text-color="white" />
          </div>

          <div class="photo-grid q-mb-md" v-if="escadaPhotos.length">
            <div v-for="(photo, idx) in escadaPhotos" :key="idx" class="relative-position">
              <img :src="photo.previewUrl" class="photo-thumb" />
              <q-btn
                round dense icon="close" color="negative" size="xs"
                class="absolute-top-right q-ma-xs"
                @click="removePhoto(escadaPhotos, idx)"
              />
            </div>
          </div>

          <q-btn
            :unelevated="escadaPhotos.length === 0"
            :outline="escadaPhotos.length > 0"
            rounded color="warning"
            :icon="escadaPhotos.length === 0 ? 'camera_alt' : 'add_a_photo'"
            :label="escadaPhotos.length === 0 ? 'Fotografar amarração' : 'Adicionar mais fotos'"
            class="full-width"
            @click="openCamera('escada')"
          />
        </q-card-section>
      </q-card>

      <q-btn
        unelevated rounded color="primary"
        label="Próximo" icon-right="arrow_forward"
        class="full-width" size="lg"
        :disable="epiPhotos.length < 2"
        @click="step = 2"
      />
    </div>

    <!-- ── Step 2: Activity ──────────────────────────────────── -->
    <div v-if="step === 2">
      <q-select
        v-model="form.activity"
        :options="filteredActivities"
        option-label="nome"
        label="Atividade / Serviço *"
        outlined class="q-mb-md"
        :rules="[v => !!v || 'Informe a atividade']"
        use-input input-debounce="0" new-value-mode="add-unique"
        @filter="filterActivities"
        @new-value="createActivity"
        hint="Selecione da lista ou digite um serviço personalizado"
      >
        <template #prepend><q-icon name="task" /></template>
        <template #no-option="{ inputValue }">
          <q-item clickable @click="createActivity(inputValue, v => { form.activity = v })">
            <q-item-section>
              <q-item-label class="text-primary">
                <q-icon name="add" /> Adicionar "{{ inputValue }}"
              </q-item-label>
            </q-item-section>
          </q-item>
        </template>
      </q-select>

      <q-input
        v-model="form.descricao"
        label="Observações (opcional)"
        outlined type="textarea" rows="2" class="q-mb-md"
      />

      <div class="flex gap-sm">
        <q-btn outline rounded color="grey" label="Voltar" class="col" @click="step = 1" />
        <q-btn
          unelevated rounded color="primary"
          label="Próximo" icon-right="arrow_forward" class="col"
          :disable="!form.activity"
          @click="step = 3"
        />
      </div>
    </div>

    <!-- ── Step 3: Fotos da atividade (≥ 1 obrigatória) ─────── -->
    <div v-if="step === 3">
      <q-card flat bordered class="q-mb-md" style="border-radius: 12px;">
        <q-card-section>
          <div class="text-subtitle1 text-weight-bold q-mb-xs">
            <q-icon name="photo_camera" color="primary" class="q-mr-xs" />
            Fotos da atividade
          </div>
          <div class="text-caption text-grey-6 q-mb-md">
            Registre ao menos <strong>1 foto</strong> da atividade realizada em campo.
          </div>

          <div class="flex justify-between items-center q-mb-sm">
            <span class="text-caption">Fotos tiradas:</span>
            <q-badge
              :color="atividadePhotos.length >= 1 ? 'positive' : 'orange'"
              :label="`${atividadePhotos.length} foto${atividadePhotos.length !== 1 ? 's' : ''}`"
              text-color="white"
            />
          </div>

          <div class="photo-grid q-mb-md" v-if="atividadePhotos.length">
            <div v-for="(photo, idx) in atividadePhotos" :key="idx" class="relative-position">
              <img :src="photo.previewUrl" class="photo-thumb" />
              <q-btn
                round dense icon="close" color="negative" size="xs"
                class="absolute-top-right q-ma-xs"
                @click="removePhoto(atividadePhotos, idx)"
              />
            </div>
          </div>

          <q-btn
            unelevated rounded
            :color="atividadePhotos.length === 0 ? 'primary' : 'secondary'"
            :icon="atividadePhotos.length === 0 ? 'camera_alt' : 'add_a_photo'"
            :label="atividadePhotos.length === 0 ? 'Tirar foto da atividade' : 'Adicionar mais fotos'"
            class="full-width"
            @click="openCamera('atividade')"
          />
        </q-card-section>
      </q-card>

      <div class="flex gap-sm">
        <q-btn outline rounded color="grey" label="Voltar" class="col" @click="step = 2" />
        <q-btn
          unelevated rounded color="primary"
          label="Próximo" icon-right="arrow_forward" class="col"
          :disable="atividadePhotos.length < 1"
          @click="step = 4"
        />
      </div>
    </div>

    <!-- ── Step 4: Confirm ───────────────────────────────────── -->
    <div v-if="step === 4">
      <q-card flat bordered class="q-mb-md" style="border-radius: 12px;">
        <q-card-section>
          <div class="text-subtitle1 text-weight-bold q-mb-md">Resumo do registro</div>

          <q-list dense>
            <q-item>
              <q-item-section avatar><q-icon name="badge" color="primary" /></q-item-section>
              <q-item-section>
                <q-item-label caption>Equipe</q-item-label>
                <q-item-label>{{ session.prefixo }} — {{ session.equipeName }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section avatar><q-icon name="task" color="primary" /></q-item-section>
              <q-item-section>
                <q-item-label caption>Atividade</q-item-label>
                <q-item-label>{{ selectedActivityName }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section avatar><q-icon name="safety_check" color="positive" /></q-item-section>
              <q-item-section>
                <q-item-label caption>Fotos EPI</q-item-label>
                <q-item-label>{{ epiPhotos.length }} foto(s) ✓</q-item-label>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section avatar><q-icon name="photo_camera" color="blue" /></q-item-section>
              <q-item-section>
                <q-item-label caption>Fotos da atividade</q-item-label>
                <q-item-label>{{ atividadePhotos.length }} foto(s) ✓</q-item-label>
              </q-item-section>
            </q-item>
            <q-item v-if="escadaPhotos.length">
              <q-item-section avatar><q-icon name="stairs" color="warning" /></q-item-section>
              <q-item-section>
                <q-item-label caption>Amarração de escada</q-item-label>
                <q-item-label>{{ escadaPhotos.length }} foto(s) ✓</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>

      <q-card v-if="!onlineStore.isOnline" flat class="bg-orange-1 q-mb-md" style="border-radius: 12px;">
        <q-card-section class="q-pa-sm text-orange-9">
          <q-icon name="wifi_off" class="q-mr-xs" />
          Sem internet — dados salvos localmente e enviados quando houver conexão.
        </q-card-section>
      </q-card>

      <div class="flex gap-sm">
        <q-btn outline rounded color="grey" label="Voltar" class="col" @click="step = 3" />
        <q-btn
          unelevated rounded color="positive"
          label="Salvar" icon="save" class="col"
          :loading="saving"
          @click="saveService"
        />
      </div>
    </div>

    <!-- Orientação inicial -->
    <q-dialog v-model="showTip" position="bottom" seamless>
      <q-card style="border-radius: 20px 20px 0 0; max-width: 600px; width: 100%;">
        <q-card-section class="q-pt-lg q-pb-xs text-center">
          <q-icon name="info" color="primary" size="36px" />
          <div class="text-h6 text-weight-bold q-mt-sm">Como registrar o serviço</div>
          <div class="text-caption text-grey-6">Siga os passos abaixo para um registro correto</div>
        </q-card-section>

        <q-card-section class="q-pt-sm q-pb-md">
          <q-list>
            <q-item class="q-mb-sm tip-item">
              <q-item-section avatar>
                <q-avatar color="primary" text-color="white" size="42px">
                  <q-icon name="safety_check" />
                </q-avatar>
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-weight-bold">Verificação de EPI</q-item-label>
                <q-item-label caption>
                  Tire <strong>no mínimo 2 fotos</strong> mostrando o eletricista com todos os equipamentos de proteção individual (capacete, luvas, óculos etc.).
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-separator inset="item" class="q-my-xs" />

            <q-item class="q-mt-sm tip-item">
              <q-item-section avatar>
                <q-avatar color="warning" text-color="white" size="42px">
                  <q-icon name="stairs" />
                </q-avatar>
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-weight-bold">
                  Amarração de escada
                  <q-badge color="grey-5" label="opcional" class="q-ml-xs" />
                </q-item-label>
                <q-item-label caption>
                  Se o serviço envolver uso de escada, fotografe a amarração antes de subir. Caso não haja escada, pode pular esta etapa.
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>

        <q-card-section class="q-pt-none q-pb-lg q-px-lg">
          <q-btn
            unelevated rounded color="primary"
            label="Entendido, vamos lá!"
            icon-right="arrow_forward"
            class="full-width"
            size="md"
            v-close-popup
          />
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Camera modal -->
    <CameraCapture
      v-if="showCamera"
      :tipo="cameraTipo"
      :equipe="`${session.prefixo} — ${session.equipeName}`"
      @captured="onPhotoCaptured"
      @cancel="showCamera = false"
    />
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from 'src/stores/auth'
import { useEvidenceStore } from 'src/stores/evidence'
import { useOnlineStore } from 'src/stores/online'
import { supabase } from 'src/services/supabase'
import { offlineDB, isLostConnection } from 'src/services/localDB'
import { useQuasar } from 'quasar'
import CameraCapture from 'src/components/mobile/CameraCapture.vue'

const DRAFT_KEY = 'sgp_rascunho_servico'

const router = useRouter()
const authStore = useAuthStore()
const evidenceStore = useEvidenceStore()
const onlineStore = useOnlineStore()
const $q = useQuasar()

const session = authStore.mobileSession
const step = ref(1)
const saving = ref(false)
const showCamera = ref(false)
const cameraTipo = ref('epi')
const showTip = ref(false)
const activities = ref([])

// ID do rascunho atual — prefixo 'draft_' para que o sync engine ignore
// até que o serviço seja finalizado e as fotos sejam remapeadas para 'local_*'
const draftId = ref(null)

// Wake Lock — mantém tela ligada durante o registro no campo
let wakeLock = null
async function acquireWakeLock () {
  if ('wakeLock' in navigator) {
    try { wakeLock = await navigator.wakeLock.request('screen') } catch {}
  }
}
function releaseWakeLock () {
  wakeLock?.release().catch(() => {})
  wakeLock = null
}

const epiPhotos = ref([])
const atividadePhotos = ref([])
const escadaPhotos = ref([])
const filteredActivities = ref([])

const form = ref({
  activity: null,
  activityLabel: '',
  descricao: ''
})

const selectedActivityName = computed(() => {
  if (!form.value.activity) return ''
  if (typeof form.value.activity === 'string') return form.value.activity
  return form.value.activity.nome || ''
})

function filterActivities (val, update) {
  update(() => {
    if (!val) {
      filteredActivities.value = activities.value
    } else {
      const needle = val.toLowerCase()
      filteredActivities.value = activities.value.filter(a => a.nome.toLowerCase().includes(needle))
    }
  })
}

function createActivity (val, done) {
  if (val.trim()) {
    done(val.trim(), 'add-unique')
  }
}

function readDraftMeta () {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') } catch { return null }
}

function writeDraftMeta (id) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ id, equipeId: session.equipeId })) } catch {}
}

function clearDraftMeta () {
  try { localStorage.removeItem(DRAFT_KEY) } catch {}
}

async function restoreDraftPhotos (id) {
  const rows = await offlineDB.getPhotosByService(id)
  for (const row of rows) {
    const blobData = row.blob instanceof ArrayBuffer
      ? new Blob([row.blob], { type: 'image/jpeg' })
      : row.blob
    if (!blobData) continue
    const previewUrl = URL.createObjectURL(blobData)
    const map = { epi: epiPhotos, atividade: atividadePhotos, escada: escadaPhotos }
    const target = map[row.tipo] || atividadePhotos
    target.value.push({ blob: blobData, previewUrl, dbId: row.id })
  }
}

onMounted(async () => {
  acquireWakeLock()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') acquireWakeLock()
  })

  // Verifica rascunho salvo de sessão anterior (app minimizado/encerrado)
  const draft = readDraftMeta()
  if (draft?.id && draft.equipeId === session.equipeId) {
    draftId.value = draft.id
    await restoreDraftPhotos(draft.id)
    // Só exibe dica se não há fotos restauradas
    showTip.value = epiPhotos.value.length === 0
  } else {
    // Rascunho de outra equipe: descarta as fotos órfãs
    if (draft?.id) {
      offlineDB.deletePhotosByServiceId(draft.id).catch(() => {})
    }
    draftId.value = `draft_${Date.now()}`
    writeDraftMeta(draftId.value)
    showTip.value = true
  }

  try {
    if (onlineStore.isOnline) {
      const { data, error } = await supabase.from('activities').select('*').order('nome')
      if (error) throw error
      activities.value = data || []
      for (const a of activities.value) await offlineDB.saveActivity({ ...a })
    } else {
      activities.value = await offlineDB.getActivities()
    }
  } catch {
    activities.value = await offlineDB.getActivities()
  }
  filteredActivities.value = activities.value
})

onUnmounted(releaseWakeLock)

function openCamera (tipo) {
  cameraTipo.value = tipo
  showCamera.value = true
}

async function onPhotoCaptured (blob) {
  try {
    // Persiste imediatamente no IndexedDB — sobrevive ao app ser encerrado pelo SO
    const dbId = await offlineDB.savePhoto({
      serviceId: draftId.value,
      tipo: cameraTipo.value,
      blob
    })
    const previewUrl = URL.createObjectURL(blob)
    const map = { epi: epiPhotos, atividade: atividadePhotos, escada: escadaPhotos }
    const target = map[cameraTipo.value] || atividadePhotos
    target.value.push({ blob, previewUrl, dbId })
    showCamera.value = false
  } catch (e) {
    // Mantém a câmera aberta para o usuário refazer ou cancelar
    $q.notify({ type: 'negative', message: 'Não foi possível salvar a foto. Tente novamente.' })
  }
}

async function removePhoto (list, idx) {
  const photo = list.value[idx]
  URL.revokeObjectURL(photo.previewUrl)
  if (photo.dbId) await offlineDB.deletePhoto(photo.dbId)
  list.value.splice(idx, 1)
}

async function saveService () {
  saving.value = true
  try {
    const activityId = typeof form.value.activity === 'object'
      ? (form.value.activity?.id || null)
      : null

    // Cria o registro do serviço e obtém o localId (local_*)
    const serviceId = await offlineDB.saveService({
      teamId: session.equipeId,
      activityId,
      activityName: selectedActivityName.value,
      descricao: form.value.descricao,
      colaboradores: [...(session.colaboradores || [])],
      data: session.data
    })

    // Remapeia as fotos do rascunho para o serviço real —
    // a partir daqui o sync engine passa a enxergá-las
    await offlineDB.updatePhotosServiceId(draftId.value, serviceId)

    // Limpa o rascunho
    clearDraftMeta()

    if (onlineStore.isOnline) {
      await evidenceStore.syncPending()
    }

    $q.notify({ type: 'positive', message: 'Serviço registrado com sucesso!' })
    router.replace('/m/home')
  } catch (e) {
    $q.notify({
      type: 'negative',
      message: isLostConnection(e)
        ? 'O armazenamento do celular falhou. Feche e abra o app e toque em Salvar de novo: o rascunho e as fotos continuam guardados.'
        : 'Erro ao salvar: ' + e.message,
      timeout: 8000
    })
  } finally {
    saving.value = false
  }
}
</script>
