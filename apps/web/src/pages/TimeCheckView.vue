<template>
  <div class="time-page">
    <header class="time-page__head">
      <h1 class="time-page__title">{{ t('timeCheck.title') }}</h1>
      <p class="time-page__desc">{{ t('timeCheck.description') }}</p>
    </header>

    <div class="time-page__grid">
      <section class="time-page__panel">
        <div class="panel__head">
          <h2 class="panel__title">{{ t('timeCheck.serverCard') }}</h2>
          <el-button :loading="loading" @click="sync">
            <el-icon class="panel__icon"><Refresh /></el-icon>
            {{ loading ? t('timeCheck.syncing') : t('timeCheck.sync') }}
          </el-button>
        </div>

        <div class="clock">
          <p class="clock__time">{{ serverClock }}</p>
          <p class="clock__date">{{ serverDate }}</p>
          <span class="clock__badge">
            <span class="clock__dot" />
            {{ t('timeCheck.source') }}
          </span>
        </div>

        <el-descriptions :column="1" border class="panel__table">
          <el-descriptions-item :label="t('timeCheck.timestamp')">
            <code class="panel__mono">{{ serverNow }}</code>
          </el-descriptions-item>
          <el-descriptions-item :label="t('timeCheck.timezone')">
            {{ serverZone }}
          </el-descriptions-item>
        </el-descriptions>
      </section>

      <section class="time-page__panel">
        <div class="panel__head">
          <h2 class="panel__title">{{ t('timeCheck.compareCard') }}</h2>
        </div>

        <div class="compare">
          <div class="compare__row">
            <span class="compare__label">{{ t('timeCheck.local') }}</span>
            <code class="compare__value">{{ localClock }}</code>
          </div>
          <div class="compare__row">
            <span class="compare__label">{{ t('timeCheck.server') }}</span>
            <code class="compare__value">{{ serverClock }}</code>
          </div>
          <div class="compare__row" :class="{ 'compare__row--warn': driftWarning }">
            <span class="compare__label">{{ t('timeCheck.drift') }}</span>
            <code class="compare__value">
              {{ t('timeCheck.driftSeconds', { seconds: driftSeconds }) }}
            </code>
          </div>
        </div>

        <el-alert
          v-if="synced"
          class="panel__alert"
          :type="driftWarning ? 'warning' : 'success'"
          :closable="false"
          show-icon
          :title="
            driftWarning
              ? t('timeCheck.driftWarn', { seconds: driftSeconds })
              : t('timeCheck.driftOk')
          "
        />
      </section>
    </div>

    <section class="time-page__panel">
      <div class="panel__head">
        <h2 class="panel__title">{{ t('timeCheck.guideTitle') }}</h2>
      </div>

      <el-steps :active="4" finish-status="success" align-center class="guide__steps">
        <el-step
          :title="t('timeCheck.steps.record')"
          :description="t('timeCheck.steps.recordDesc')"
        />
        <el-step
          :title="t('timeCheck.steps.detect')"
          :description="t('timeCheck.steps.detectDesc')"
        />
        <el-step
          :title="t('timeCheck.steps.freeze')"
          :description="t('timeCheck.steps.freezeDesc')"
        />
        <el-step
          :title="t('timeCheck.steps.calibrate')"
          :description="t('timeCheck.steps.calibrateDesc')"
        />
      </el-steps>

      <div class="guide__grid">
        <article class="guide__card">
          <h3 class="guide__title">{{ t('timeCheck.faq.whyTitle') }}</h3>
          <p class="guide__text">{{ t('timeCheck.faq.whyText') }}</p>
        </article>
        <article class="guide__card">
          <h3 class="guide__title">{{ t('timeCheck.faq.toleranceTitle') }}</h3>
          <p class="guide__text">{{ t('timeCheck.faq.toleranceText') }}</p>
        </article>
        <article class="guide__card">
          <h3 class="guide__title">{{ t('timeCheck.faq.recoverTitle') }}</h3>
          <p class="guide__text">{{ t('timeCheck.faq.recoverText') }}</p>
        </article>
      </div>
    </section>

    <section class="time-page__panel">
      <div class="panel__head">
        <h2 class="panel__title">{{ t('backup.title') }}</h2>
        <div class="backup__actions">
          <el-button :loading="exporting" @click="exportData">{{ t('backup.export') }}</el-button>
          <el-button :loading="importing" @click="pickFile">{{ t('backup.import') }}</el-button>
        </div>
      </div>

      <p class="guide__text">{{ t('backup.description') }}</p>
      <p class="backup__hint">{{ t('backup.importHint') }}</p>

      <input
        ref="fileInput"
        class="backup__file"
        type="file"
        accept="application/json,.json"
        @change="onFileChange"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { exportBackup, importBackup } from '@/api/backup'
import { getServerTime } from '@/api/time'
import { Refresh } from '@/components/icons'
import { formatDate } from '@/utils/format'
import { showMessage } from '@/utils/feedback'

const { t, locale } = useI18n()

// 5 秒是校时容忍线，超过就提示偏差过大
const DRIFT_THRESHOLD = 5000

const serverBase = ref(0)
const syncedAt = ref(0)
const localNow = ref(Date.now())
const serverZone = ref('UTC+8')
const loading = ref(false)
const fileInput = ref<HTMLInputElement>()
const exporting = ref(false)
const importing = ref(false)

let timer: number | undefined

const synced = computed(() => serverBase.value > 0)
// 同步之后本地走过的时间要补到服务器时间上，否则数字是停的
const serverNow = computed(() =>
  synced.value ? serverBase.value + (localNow.value - syncedAt.value) : 0,
)
const drift = computed(() => (synced.value ? serverBase.value - syncedAt.value : 0))
const driftSeconds = computed(() => Math.round(Math.abs(drift.value) / 1000))
const driftWarning = computed(() => Math.abs(drift.value) > DRIFT_THRESHOLD)

const serverClock = computed(() =>
  synced.value ? formatDate(serverNow.value, locale.value, { timeStyle: 'medium' }) : '--:--:--',
)
const serverDate = computed(() =>
  synced.value ? formatDate(serverNow.value, locale.value, { dateStyle: 'full' }) : '',
)
const localClock = computed(() => formatDate(localNow.value, locale.value, { timeStyle: 'medium' }))

function notifyError(error: unknown) {
  const code = error instanceof ApiError ? error.code : NETWORK_ERROR
  const detail = error instanceof ApiError ? error.detail : {}
  showMessage(t(errorMessageKey(code), detail), 'error')
}

async function exportData() {
  exporting.value = true
  try {
    const { backup } = await exportBackup()
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 10)

    link.href = url
    link.download = `beehive-backup-${stamp}.json`
    link.click()
    URL.revokeObjectURL(url)
    showMessage(t('backup.exported'), 'success')
  } catch (error) {
    notifyError(error)
  } finally {
    exporting.value = false
  }
}

function pickFile() {
  fileInput.value?.click()
}

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // 清空 value，同一个文件改过之后再选也能触发 change
  input.value = ''
  if (!file) return

  let payload: unknown
  try {
    payload = JSON.parse(await file.text())
  } catch {
    showMessage(t('backup.invalidFile'), 'error')
    return
  }

  importing.value = true
  try {
    const result = await importBackup(payload)
    showMessage(
      t('backup.imported', { projects: result.projects, licenses: result.licenses }),
      'success',
    )
  } catch (error) {
    notifyError(error)
  } finally {
    importing.value = false
  }
}

async function sync() {
  loading.value = true
  try {
    const data = await getServerTime()
    serverBase.value = data.serverTime
    syncedAt.value = Date.now()
    localNow.value = syncedAt.value
    serverZone.value = data.timezone
  } catch (error) {
    notifyError(error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void sync()
  timer = window.setInterval(() => {
    localNow.value = Date.now()
  }, 1000)
})

onUnmounted(() => {
  if (timer !== undefined) window.clearInterval(timer)
})
</script>

<style scoped lang="less">
.time-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.time-page__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.time-page__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.time-page__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.time-page__panel {
  padding: 20px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.panel__title {
  font-size: var(--bh-font-size-lg);
}

.panel__icon {
  margin-right: 6px;
}

.panel__table {
  margin-top: 16px;
}

.panel__mono {
  font-family: var(--bh-font-mono);
  font-size: 12px;
}

.panel__alert {
  margin-top: 16px;
}

.clock {
  display: flex;
  align-items: center;
  flex-direction: column;
  padding: 16px 0 8px;
  text-align: center;
}

.clock__time {
  color: var(--bh-color-primary-strong);
  font-family: var(--bh-font-mono);
  font-size: 48px;
  font-weight: 700;
  letter-spacing: 2px;
  line-height: 1.1;
}

.clock__date {
  margin-top: 8px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.clock__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding: 4px 12px;
  border-radius: 999px;
  background-color: var(--bh-color-surface-muted);
  color: var(--bh-color-text-secondary);
  font-size: 12px;
}

.clock__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--bh-color-success);
}

.compare {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.compare__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-surface-muted);
}

.compare__row--warn {
  background-color: var(--bh-color-surface-muted);
  box-shadow: inset 3px 0 0 var(--bh-color-warning);

  .compare__value {
    color: var(--bh-color-warning);
  }
}

.compare__label {
  color: var(--bh-color-text-secondary);
  font-size: 13px;
}

.compare__value {
  color: var(--bh-color-text);
  font-family: var(--bh-font-mono);
  font-size: 14px;
  font-weight: 600;
}

.guide__steps {
  padding: 8px 0 24px;
}

.guide__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.guide__card {
  padding: 16px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-surface-muted);
}

.guide__title {
  margin-bottom: 8px;
  font-size: var(--bh-font-size-sm);
  font-weight: 600;
}

.guide__text {
  color: var(--bh-color-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.backup__actions {
  display: flex;
  gap: 12px;
}

.backup__hint {
  margin-top: 6px;
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

.backup__file {
  display: none;
}

@media (width <= 959px) {
  .time-page__grid,
  .guide__grid {
    grid-template-columns: 1fr;
  }
}
</style>
