<template>
  <div class="licenses">
    <header class="licenses__head">
      <div class="licenses__intro">
        <h1 class="licenses__title">{{ t('licenses.list.title') }}</h1>
        <p class="licenses__desc">{{ t('licenses.list.description') }}</p>
      </div>

      <el-button type="primary" @click="goIssue">
        <el-icon class="licenses__icon"><Plus /></el-icon>
        {{ t('licenses.list.actions.issue') }}
      </el-button>
    </header>

    <div class="licenses__toolbar">
      <el-input
        v-model="keyword"
        class="licenses__search"
        :placeholder="t('licenses.list.searchPlaceholder')"
        clearable
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>

      <el-select
        v-model="projectFilter"
        class="licenses__project"
        :placeholder="t('licenses.list.projectAll')"
        clearable
      >
        <el-option
          v-for="project in projectStore.items"
          :key="project.id"
          :label="project.name"
          :value="project.id"
        />
      </el-select>

      <el-segmented v-model="statusFilter" :options="statusOptions" />
    </div>

    <el-alert v-if="errorText" type="error" :closable="false" show-icon class="licenses__alert">
      <template #title>
        <span class="licenses__alert-text">{{ errorText }}</span>
        <el-button link type="primary" @click="reload">{{ t('common.retry') }}</el-button>
      </template>
    </el-alert>

    <section class="licenses__panel">
      <el-table
        v-loading="store.loading"
        :data="visible"
        :empty-text="t('common.loading')"
        row-key="id"
        class="licenses__table"
      >
        <el-table-column :label="t('licenses.list.columns.license')" min-width="200">
          <template #default="{ row }">
            <div class="cell">
              <code class="cell__id">{{ row.id.slice(0, 8) }}</code>
              <span class="cell__project">{{ row.projectName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.customer')" min-width="160">
          <template #default="{ row }">
            <div class="cell">
              <span class="cell__name">{{ row.customer.name || '—' }}</span>
              <span v-if="row.customer.contact" class="cell__muted">{{
                row.customer.contact
              }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.machine')" min-width="150">
          <template #default="{ row }">
            <el-tooltip v-if="row.machineId" :content="row.machineId" placement="top">
              <code class="cell__machine">{{ row.machineId }}</code>
            </el-tooltip>
            <span v-else class="cell__muted">{{ t('licenses.issue.unlimited') }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.limits')" width="150">
          <template #default="{ row }">
            <span class="cell__limits">{{ limitsText(row as License) }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.expires')" width="130">
          <template #default="{ row }">
            <span :class="['cell__time', { 'cell__time--expired': isExpired(row as License) }]">
              {{ expiresText(row as License) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.status')" width="104">
          <template #default="{ row }">
            <el-tag size="small" :type="statusType(row as License)" effect="light">
              {{ statusText(row as License) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.issuedAt')" width="150">
          <template #default="{ row }">
            <span class="cell__time">{{ formatDate(row.issuedAt, locale) }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('licenses.list.columns.actions')" width="150" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button
                link
                type="primary"
                tag="a"
                :href="licenseContentUrl(row.id)"
                :download="licenseFileName(row as License)"
              >
                {{ t('licenses.list.actions.download') }}
              </el-button>
              <el-button
                v-if="row.status === 'active'"
                link
                type="danger"
                @click="revokeRow(row as License)"
              >
                {{ t('licenses.list.actions.revoke') }}
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="!store.loading && visible.length === 0" class="licenses__empty">
        <el-empty :description="emptyText" :image-size="96" />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import 'element-plus/es/components/message-box/style/css'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { licenseContentUrl, licenseFileName, LICENSE_LIMITS, type License } from '@/api/licenses'
import { Plus, Search } from '@/components/icons'
import { useLicensesStore } from '@/stores/licenses'
import { useProjectsStore } from '@/stores/projects'
import { formatDate } from '@/utils/format'
import { showMessage } from '@/utils/feedback'

const { t, locale } = useI18n()
const router = useRouter()
const store = useLicensesStore()
const projectStore = useProjectsStore()

const keyword = ref('')
const projectFilter = ref('')
const statusFilter = ref('all')
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const statusOptions = computed(() => [
  { label: t('licenses.list.filter.all'), value: 'all' },
  { label: t('licenses.list.filter.active'), value: 'active' },
  { label: t('licenses.list.filter.revoked'), value: 'revoked' },
])

const visible = computed(() => {
  const needle = keyword.value.trim().toLowerCase()

  return store.items.filter((license) => {
    if (statusFilter.value !== 'all' && license.status !== statusFilter.value) return false
    if (projectFilter.value && license.projectId !== projectFilter.value) return false
    if (!needle) return true

    const haystack = [
      license.machineId,
      license.customer.name,
      license.customer.contact,
      license.customer.note,
      license.projectName,
      license.projectSlug,
    ]
      .filter((item): item is string => Boolean(item))
      .join(' ')
      .toLowerCase()

    return haystack.includes(needle)
  })
})

const errorText = computed(() =>
  errorCode.value === null ? '' : t(errorMessageKey(errorCode.value), errorDetail.value),
)

const emptyText = computed(() =>
  store.total === 0 ? t('licenses.list.empty') : t('licenses.list.emptyFiltered'),
)

function isExpired(license: License) {
  return license.expiresAt !== null && license.expiresAt < Date.now()
}

function statusText(license: License) {
  if (license.status === 'revoked') return t('licenses.list.status.revoked')
  return isExpired(license) ? t('licenses.list.status.expired') : t('licenses.list.status.active')
}

function statusType(license: License) {
  if (license.status === 'revoked') return 'danger'
  return isExpired(license) ? 'warning' : 'success'
}

function limitsText(license: License) {
  const users = license.maxUsers ?? t('licenses.issue.unlimited')
  const devices = license.maxDevices ?? t('licenses.issue.unlimited')
  return `${users} / ${devices}`
}

function expiresText(license: License) {
  return license.expiresAt === null
    ? t('licenses.issue.permanent')
    : formatDate(license.expiresAt, locale.value)
}

function notifyError(error: unknown) {
  const code = error instanceof ApiError ? error.code : NETWORK_ERROR
  const detail = error instanceof ApiError ? error.detail : {}
  showMessage(t(errorMessageKey(code), detail), 'error')
}

async function reload() {
  errorCode.value = null
  errorDetail.value = {}

  try {
    await store.load(true)
  } catch (error) {
    errorCode.value = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorDetail.value = error instanceof ApiError ? error.detail : {}
  }
}

function goIssue() {
  void router.push({ name: 'license-issue' })
}

async function askRevokeReason(): Promise<string | null> {
  try {
    const answer = (await ElMessageBox.prompt(
      t('licenses.revoke.desc'),
      t('licenses.revoke.title'),
      {
        confirmButtonText: t('licenses.revoke.confirm'),
        cancelButtonText: t('common.cancel'),
        inputPlaceholder: t('licenses.revoke.reasonPlaceholder'),
        inputValidator: (value: string) =>
          (value ?? '').length <= LICENSE_LIMITS.revokeReason ||
          t('licenses.error.revokeReason', { max: LICENSE_LIMITS.revokeReason }),
      },
    )) as unknown as { value: string }

    return answer.value ?? ''
  } catch {
    // 取消不算错误
    return null
  }
}

async function revokeRow(license: License) {
  const reason = await askRevokeReason()
  if (reason === null) return

  try {
    await store.revoke(license.id, reason)
    // 吊销后这一行就不在「有效」里了，跟归档一样自动回到全部
    statusFilter.value = 'all'
    showMessage(t('licenses.list.toast.revoked'), 'success')
  } catch (error) {
    notifyError(error)
  }
}

onMounted(() => {
  projectStore.load().catch(() => undefined)
  void reload()
})
</script>

<style scoped lang="less">
.licenses {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.licenses__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.licenses__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.licenses__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.licenses__icon {
  margin-right: 6px;
}

.licenses__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.licenses__search {
  max-width: 280px;
}

.licenses__project {
  width: 200px;
}

.licenses__alert-text {
  margin-right: 8px;
}

.licenses__panel {
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
  overflow: hidden;
}

.licenses__table {
  width: 100%;
}

.licenses__empty {
  padding: 8px 0 24px;
}

.cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell__id {
  color: var(--bh-color-text);
  font-family: var(--bh-font-mono);
  font-size: 12px;
  font-weight: 600;
}

.cell__project,
.cell__muted,
.cell__time {
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

.cell__name {
  color: var(--bh-color-text);
  font-weight: 600;
}

.cell__machine {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  color: var(--bh-color-text-secondary);
  font-family: var(--bh-font-mono);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell__limits {
  color: var(--bh-color-text-secondary);
  font-size: 13px;
}

.cell__time--expired {
  color: var(--bh-color-warning);
}

.row-actions {
  display: flex;
  align-items: center;
}

.row-actions :deep(.el-button + .el-button) {
  margin-left: 12px;
}

@media (width <= 640px) {
  .licenses__search,
  .licenses__project {
    max-width: none;
    flex: 1 1 100%;
    width: 100%;
  }
}
</style>
