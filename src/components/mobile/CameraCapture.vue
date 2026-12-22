<template>
  <div class="camera-overlay flex column">
    <!-- Header -->
    <div
      class="flex items-center justify-between q-pa-md"
      style="background: rgba(0,0,0,0.7); padding-top: max(16px, env(safe-area-inset-top));"
    >
      <div style="width: 96px;">
        <q-btn flat dense no-caps icon="close" label="Cancelar" color="white" @click="$emit('cancel')" />
      </div>
      <div class="text-white text-center">
        <div class="text-subtitle2 text-weight-bold">
          {{ tipo === 'epi' ? '📸 Foto de EPI' : '📸 Foto da Atividade' }}
        </div>
        <div class="text-caption text-grey-4">
          {{ tipo === 'epi' ? 'Mostre todos os equipamentos de segurança' : 'Registre a atividade em execução' }}
        </div>
      </div>
      <div style="width: 96px;" /> <!-- spacer -->
    </div>

    <!-- Video preview or captured image -->
    <div class="col relative-position flex items-center justify-center" style="background:#000;">
      <video
        v-show="!capturedImage"
        ref="videoEl"
        autoplay
        playsinline
        muted
        class="fit"
        style="object-fit: cover;"
      />
      <img
        v-if="capturedImage"
        :src="capturedImage"
        class="fit"
        style="object-fit: contain;"
      />

      <!-- Guide overlay for EPI -->
      <div v-if="tipo === 'epi' && !capturedImage" class="absolute-full flex column items-center justify-center" style="pointer-events:none;">
        <div
          style="
            width: 75%;
            height: 80%;
            border: 2px solid rgba(255,255,255,0.5);
            border-radius: 12px;
            box-shadow: 0 0 0 9999px rgba(0,0,0,0.35);
          "
        />
        <div class="text-white text-caption q-mt-sm" style="text-shadow: 0 1px 3px #000;">
          Enquadre o colaborador na área
        </div>
      </div>

      <!-- Flash effect -->
      <div v-if="flashing" class="absolute-full bg-white" style="opacity: 0.8;" />

      <!-- Câmera indisponível ao refazer a foto: não fecha, permite tentar de novo -->
      <div
        v-if="cameraError"
        class="absolute-full flex column flex-center q-pa-lg text-center"
        style="background:#000;"
      >
        <div class="text-white q-mb-md">Não foi possível abrir a câmera.</div>
        <q-btn unelevated no-caps color="primary" icon="refresh" label="Tentar novamente" @click="reopenCamera" />
      </div>
    </div>

    <!-- Controls -->
    <div
      class="flex items-center justify-around q-pa-lg"
      style="background: rgba(0,0,0,0.85); padding-bottom: max(24px, env(safe-area-inset-bottom));"
    >
      <!-- Switch camera / Refazer -->
      <q-btn
        v-if="!capturedImage"
        flat round
        icon="flip_camera_ios"
        color="white"
        size="lg"
        @click="switchCamera"
        :disable="processing"
      />
      <q-btn
        v-else
        flat no-caps stack
        icon="replay"
        label="Refazer"
        color="orange"
        size="lg"
        style="min-width: 72px;"
        @click="retake"
      />

      <!-- Capture / Confirm -->
      <div class="flex column items-center gap-xs">
        <q-btn
          v-if="!capturedImage"
          round
          icon="camera"
          color="white"
          text-color="black"
          size="xl"
          @click="capture"
          :loading="processing"
        />
        <q-btn
          v-else
          round
          icon="check"
          color="positive"
          size="xl"
          @click="confirm"
        />
        <div class="text-caption text-grey-4">
          {{ capturedImage ? 'Confirmar' : 'Capturar' }}
        </div>
      </div>

      <div style="width:72px;" />
    </div>

    <!-- Hidden canvas -->
    <canvas ref="canvasEl" style="display:none;" />
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'

const props = defineProps({
  tipo: { type: String, default: 'atividade' },
  equipe: { type: String, default: '' }
})

const emit = defineEmits(['captured', 'cancel'])
const $q = useQuasar()

const videoEl = ref(null)
const canvasEl = ref(null)
const capturedImage = ref(null)
const capturedBlob = ref(null)
const processing = ref(false)
const flashing = ref(false)
const cameraError = ref(false)

let stream = null
let facingMode = 'environment' // default: back camera

const streamAtivo = () => !!stream && stream.getTracks().every(t => t.readyState === 'live')

onMounted(async () => {
  document.addEventListener('visibilitychange', onVisibility)
  await startCamera()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  if (capturedImage.value) URL.revokeObjectURL(capturedImage.value)
  stopCamera()
})

// Ao minimizar o app o sistema encerra a câmera; ao voltar, reabre se ainda estiver na captura
function onVisibility () {
  if (document.visibilityState === 'visible' && !capturedImage.value && !streamAtivo()) reopenCamera()
}

async function reopenCamera () {
  stopCamera()
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    })
    cameraError.value = false
    if (videoEl.value) videoEl.value.srcObject = stream
  } catch {
    cameraError.value = true
  }
}

async function startCamera (isSwitch = false) {
  stopCamera()
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    })
    if (videoEl.value) videoEl.value.srcObject = stream
  } catch {
    if (!isSwitch) {
      // Falha ao abrir câmera pela primeira vez — não há como continuar
      $q.notify({ type: 'negative', message: 'Sem acesso à câmera. Verifique as permissões do navegador.' })
      emit('cancel')
      return
    }
    // Falha ao trocar de câmera — reverte para a câmera anterior sem fechar o componente
    facingMode = facingMode === 'environment' ? 'user' : 'environment'
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      })
      if (videoEl.value) videoEl.value.srcObject = stream
      $q.notify({ type: 'warning', message: 'Câmera alternativa indisponível neste dispositivo.' })
    } catch {
      $q.notify({ type: 'negative', message: 'Sem acesso à câmera. Verifique as permissões do navegador.' })
      emit('cancel')
    }
  }
}

function stopCamera () {
  if (stream) {
    stream.getTracks().forEach(t => t.stop())
    stream = null
  }
}

async function switchCamera () {
  facingMode = facingMode === 'environment' ? 'user' : 'environment'
  await startCamera(true)
}

function getCoords () {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy }),
      () => resolve(null),
      { timeout: 5000, maximumAge: 30000 }
    )
  })
}

async function capture () {
  if (processing.value || !videoEl.value || !canvasEl.value || !videoEl.value.videoWidth) return
  processing.value = true

  // Flash effect
  flashing.value = true
  setTimeout(() => { flashing.value = false }, 200)

  // Request GPS in parallel with drawing
  const coordsPromise = getCoords()

  const video = videoEl.value
  const canvas = canvasEl.value

  canvas.width = video.videoWidth
  canvas.height = video.videoHeight

  const ctx = canvas.getContext('2d')

  if (facingMode === 'user') {
    ctx.scale(-1, 1)
    ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height)
  } else {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  }

  // Congela a imagem e mantém a câmera aberta: refazer não precisa pedir a câmera de novo
  video.pause()

  const coords = await coordsPromise

  // Reset transform antes de desenhar o watermark (câmera frontal usa scale(-1,1))
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  // Build watermark lines
  const now = new Date()
  const lines = [
    now.toLocaleString('pt-BR'),
    props.equipe || '',
    coords
      ? `GPS: ${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)} (±${Math.round(coords.acc)}m)`
      : 'GPS: indisponível'
  ].filter(Boolean)

  const fontSize = Math.max(16, Math.round(canvas.width * 0.022))
  ctx.font = `bold ${fontSize}px sans-serif`
  const lineH = fontSize + 6
  const pad = 10
  const boxH = lines.length * lineH + pad
  const boxW = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2

  ctx.fillStyle = 'rgba(0,0,0,0.6)'
  ctx.fillRect(0, canvas.height - boxH, boxW, boxH)

  ctx.fillStyle = 'white'
  lines.forEach((line, i) => {
    ctx.fillText(line, pad, canvas.height - boxH + pad + fontSize + i * lineH)
  })

  // A prévia só aparece com a foto pronta, para nunca confirmar uma foto vazia
  canvas.toBlob(blob => {
    processing.value = false
    if (!blob) {
      $q.notify({ type: 'negative', message: 'Não foi possível gerar a foto. Tente novamente.' })
      video.play().catch(() => {})
      return
    }
    capturedBlob.value = blob
    capturedImage.value = URL.createObjectURL(blob)
  }, 'image/jpeg', 0.85)
}

function retake () {
  if (capturedImage.value) URL.revokeObjectURL(capturedImage.value)
  capturedImage.value = null
  capturedBlob.value = null
  if (streamAtivo()) videoEl.value?.play().catch(() => {})
  else reopenCamera()
}

function confirm () {
  if (!capturedBlob.value) return
  emit('captured', capturedBlob.value)
}
</script>
