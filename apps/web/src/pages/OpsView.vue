<template>
  <div class="ops">
    <header class="ops__head">
      <div class="ops__intro">
        <h1 class="ops__title">{{ t('ops.title') }}</h1>
        <p class="ops__desc">{{ t('ops.description') }}</p>
      </div>

      <div class="ops__actions">
        <el-button :loading="loading" @click="load">
          <el-icon class="ops__icon"><Refresh /></el-icon>
          {{ t('ops.refresh') }}
        </el-button>
        <el-button
          type="primary"
          :loading="backingUp"
          :disabled="!status?.backup.configured"
          @click="backupNow"
        >
          {{ backingUp ? t('ops.backup.running') : t('ops.backup.run') }}
        </el-button>
      </div>
    </header>

    <el-alert v-if="errorText" type="error" :closable="false" show-icon class="ops__alert">
      <template #title>
        <span class="ops__alert-text">{{ errorText }}</span>
        <el-button link type="primary" @click="load">{{ t('common.retry') }}</el-button>
      </template>
    </el-alert>

    <el-alert
      v-if="issueText"
      :title="issueText"
      :type="hasError ? 'error' : 'warning'"
      :closable="false"
      show-icon
    />

    <div class="ops__grid">
      <section class="ops__card">
        <h2 class="ops__card-title">{{ t('ops.service.title') }}</h2>
        <dl class="ops__list">
          <div class="ops__row">
            <dt>{{ t('ops.service.version') }}</dt>
            <dd>
              <code class="ops__mono">v{{ health?.version ?? '—' }}</code>
            </dd>
          </div>
          <div class="ops__row">
            <dt>{{ t('ops.service.database') }}</dt>
            <dd>
              <el-tag
                size="small"
                :type="health?.db === 'up' ? 'success' : 'danger'"
                effect="light"
              >
                {{ health?.db === 'up' ? t('ops.service.up') : t('ops.service.down') }}
              </el-tag>
            </dd>
          </div>
          <div class="ops__row">
            <dt>{{ t('ops.service.checkedAt') }}</dt>
            <dd>
              {{ status ? formatDate(status.checkedAt, locale, { timeStyle: 'medium' }) : '—' }}
            </dd>
          </div>
        </dl>
      </section>

      <section class="ops__card">
        <h2 class="ops__card-title">{{ t('ops.data.title') }}</h2>
        <dl class="ops__list">
          <div class="ops__row">
            <dt>{{ t('ops.data.accounts') }}</dt>
            <dd>
              {{ status?.counts.activeAccounts ?? '—' }} / {{ status?.counts.accounts ?? '—' }}
            </dd>
          </div>
          <div class="ops__row">
            <dt>{{ t('ops.data.projects') }}</dt>
            <dd>{{ status?.counts.projects ?? '—' }}</dd>
          </div>
          <div class="ops__row">
            <dt>{{ t('ops.data.licenses') }}</dt>
            <dd>
              {{ status?.counts.activeLicenses ?? '—' }} / {{ status?.counts.licenses ?? '—' }}
            </dd>
          </div>
          <div
            class="ops__row"
            :class="{ 'ops__row--warn': (status?.counts.expiringLicenses ?? 0) > 0 }"
          >
            <dt>{{ t('ops.data.expiring') }}</dt>
            <dd>{{ status?.counts.expiringLicenses ?? '—' }}</dd>
          </div>
        </dl>
      </section>
    </div>

    <section class="ops__card">
      <div class="ops__card-head">
        <h2 class="ops__card-title">{{ t('ops.backup.title') }}</h2>
        <span class="ops__hint">
          {{ t('ops.backup.retention', { hours: status?.backup.staleHours ?? 0 }) }}
        </span>
      </div>

      <el-alert
        v-if="status && !status.backup.configured"
        :title="t('ops.backup.notConfigured')"
        type="info"
        :closable="false"
        show-icon
        class="ops__inline-alert"
      />

      <el-table v-if="status" :data="status.backup.recent" row-key="id" class="ops__table">
        <el-table-column :label="t('ops.backup.columns.time')" width="180">
          <template #default="{ row }">
            <span class="ops__time">{{
              formatDate(row.createdAt, locale, { timeStyle: 'medium' })
            }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="t('ops.backup.columns.trigger')" width="110">
          <template #default="{ row }">
            {{ t(`ops.backup.trigger.${row.trigger}`) }}
          </template>
        </el-table-column>
        <el-table-column :label="t('ops.backup.columns.status')" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'ok' ? 'success' : 'danger'" effect="light">
              {{ t(`ops.backup.status.${row.status}`) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="t('ops.backup.columns.size')" width="100">
          <template #default="{ row }">
            {{ row.size ? formatSize(row.size) : '—' }}
          </template>
        </el-table-column>
        <el-table-column :label="t('ops.backup.columns.key')" min-width="240">
          <template #default="{ row }">
            <code v-if="row.key" class="ops__mono">{{ row.key }}</code>
            <span v-else class="ops__failure">{{ row.message ?? '—' }}</span>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="status && status.backup.recent.length === 0" class="ops__empty">
        <el-empty :description="t('ops.backup.empty')" :image-size="80" />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { getHealth, getOpsStatus, runBackupNow, type OpsStatus } from '@/api/ops'
import { Refresh } from '@/components/icons'
import { showMessage } from '@/utils/feedback'
import { formatDate } from '@/utils/format'

const { t, te, locale } = useI18n()

const status = ref<OpsStatus | null>(null)
const health = ref<{ version: string; db: string } | null>(null)
const loading = ref(false)
const backingUp = ref(false)
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const errorText = computed(() => {
  if (errorCode.value === null) return ''
  return t(errorMessageKey(errorCode.value), errorDetail.value)
})

const hasError = computed(
  () => status.value?.issues.some((issue) => issue.level === 'error') ?? false,
)

// 把问题清单拼成一句话，不同问题之间用顿号隔开
const issueText = computed(() => {
  const issues = status.value?.issues ?? []
  if (issues.length === 0) return ''

  return issues
    .map((issue) => {
      const key = `ops.issue.${issue.code}`
      return te(key) ? t(key, issue.detail) : issue.code
    })
    .join(' · ')
})

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function notifyError(error: unknown) {
  const code = error instanceof ApiError ? error.code : NETWORK_ERROR
  const detail = error instanceof ApiError ? error.detail : {}
  showMessage(t(errorMessageKey(code), detail), 'error')
}

async function load() {
  loading.value = true
  errorCode.value = null

  // 健康检查是公开只读接口，顺手取版本与库状态给卡片用
  const [, report] = await Promise.allSettled([getOpsStatus(), getHealth()])

  if (report.status === 'fulfilled') health.value = report.value
  if (status.value === null && report.status === 'rejected') health.value = null

  if (report.status === 'rejected' && report.reason instanceof ApiError) {
    errorCode.value = report.reason.code
    errorDetail.value = report.reason.detail
  }

  try {
    status.value = await getOpsStatus()
  } catch (error) {
    errorCode.value = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorDetail.value = error instanceof ApiError ? error.detail : {}
  } finally {
    loading.value = false
  }
}

async function backupNow() {
  backingUp.value = true
  try {
    const result = await runBackupNow()
    showMessage(t('ops.backup.done', { key: result.key }), 'success')
    await load()
  } catch (error) {
    notifyError(error)
  } finally {
    backingUp.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="less">
.ops {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.ops__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.ops__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.ops__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.ops__actions {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}

.ops__icon {
  margin-right: 6px;
}

.ops__alert-text {
  margin-right: 8px;
}

.ops__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.ops__card {
  padding: 20px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.ops__card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.ops__card-title {
  font-size: var(--bh-font-size-lg);
}

.ops__hint {
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

.ops__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
}

.ops__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-surface-muted);
  font-size: 13px;
}

.ops__row dt {
  color: var(--bh-color-text-secondary);
}

.ops__row dd {
  color: var(--bh-color-text);
  font-weight: 500;
}

.ops__row--warn dd {
  color: var(--bh-color-warning);
}

.ops__mono {
  font-family: var(--bh-font-mono);
  font-size: 12px;
}

.ops__time {
  color: var(--bh-color-text-secondary);
  font-size: 13px;
}

.ops__failure {
  color: var(--bh-color-danger);
  font-size: 12px;
}

.ops__inline-alert {
  margin-bottom: 12px;
}

.ops__empty {
  padding: 16px 0 24px;
}

@media (width <= 959px) {
  .ops__head {
    flex-direction: column;
  }

  .ops__grid {
    grid-template-columns: 1fr;
  }
}
</style>
