<template>
  <div class="audit">
    <header class="audit__head">
      <div class="audit__intro">
        <h1 class="audit__title">{{ t('audit.title') }}</h1>
        <p class="audit__desc">{{ t('audit.description') }}</p>
      </div>

      <div class="audit__actions">
        <el-select
          v-model="action"
          class="audit__filter"
          :placeholder="t('audit.filterAll')"
          clearable
          @change="reload"
        >
          <el-option v-for="item in actions" :key="item" :label="actionLabel(item)" :value="item">
            <span class="audit__option">{{ actionLabel(item) }}</span>
            <code class="audit__code">{{ item }}</code>
          </el-option>
        </el-select>

        <el-button :loading="loading" @click="load">
          <el-icon class="audit__icon"><Refresh /></el-icon>
          {{ t('audit.refresh') }}
        </el-button>
      </div>
    </header>

    <el-alert v-if="errorText" type="error" :closable="false" show-icon class="audit__alert">
      <template #title>
        <span class="audit__alert-text">{{ errorText }}</span>
        <el-button link type="primary" @click="load">{{ t('common.retry') }}</el-button>
      </template>
    </el-alert>

    <section class="audit__panel">
      <el-table v-loading="loading" :data="items" row-key="id" class="audit__table">
        <el-table-column :label="t('audit.columns.time')" width="180">
          <template #default="{ row }">
            <span class="cell__time">{{
              formatDate(row.createdAt, locale, { timeStyle: 'medium' })
            }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('audit.columns.action')" width="200">
          <template #default="{ row }">
            <div class="cell">
              <span>{{ actionLabel(row.action) }}</span>
              <code v-if="actionLabel(row.action) !== row.action" class="audit__code">
                {{ row.action }}
              </code>
            </div>
          </template>
        </el-table-column>

        <el-table-column :label="t('audit.columns.actor')" width="140">
          <template #default="{ row }">
            <span>{{ row.actor ?? t('audit.system') }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('audit.columns.target')" min-width="160">
          <template #default="{ row }">
            <code v-if="row.target" class="audit__code audit__code--target">{{ row.target }}</code>
            <span v-else class="cell__muted">—</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('audit.columns.ip')" width="140">
          <template #default="{ row }">
            <span class="cell__time">{{ row.ip ?? '—' }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('audit.columns.detail')" min-width="200">
          <template #default="{ row }">
            <span v-if="detailText(row.detail)" class="cell__detail">{{
              detailText(row.detail)
            }}</span>
            <span v-else class="cell__muted">—</span>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="!loading && items.length === 0" class="audit__empty">
        <el-empty :description="t('audit.empty')" :image-size="96" />
      </div>

      <div v-if="total > pageSize" class="audit__pager">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next, total"
          background
          @current-change="load"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { listAuditLogs, type AuditEntry } from '@/api/audit'
import { errorMessageKey } from '@/api/errorMessages'
import { Refresh } from '@/components/icons'
import { formatDate } from '@/utils/format'

const { t, locale, te } = useI18n()

const items = ref<AuditEntry[]>([])
const actions = ref<string[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const action = ref('')
const loading = ref(false)
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const errorText = computed(() => {
  if (errorCode.value === null) return ''
  return t(errorMessageKey(errorCode.value), errorDetail.value)
})

// 词条缺了就直接显示原始动作名，界面不至于出现空行
function actionLabel(code: string): string {
  const key = `audit.action.${toCamel(code)}`
  return te(key) ? t(key) : code
}

// 动作名带点，词条里不收这种键，转成驼峰再查
function toCamel(code: string): string {
  return code.replace(/[.-](\w)/g, (_, char: string) => char.toUpperCase())
}

function detailText(detail: unknown): string {
  if (detail === null || detail === undefined) return ''
  if (typeof detail === 'string') return detail
  if (typeof detail === 'object') {
    return Object.entries(detail as Record<string, unknown>)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(' · ')
  }
  return String(detail)
}

async function load() {
  loading.value = true
  errorCode.value = null
  try {
    const data = await listAuditLogs({
      page: page.value,
      pageSize: pageSize.value,
      action: action.value || undefined,
    })
    items.value = data.items
    actions.value = data.actions
    total.value = data.total
    pageSize.value = data.pageSize
  } catch (error) {
    errorCode.value = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorDetail.value = error instanceof ApiError ? error.detail : {}
  } finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  void load()
}

onMounted(load)
</script>

<style scoped lang="less">
.audit {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.audit__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.audit__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.audit__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.audit__actions {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}

.audit__filter {
  width: 220px;
}

.audit__option {
  margin-right: 8px;
}

.audit__icon {
  margin-right: 6px;
}

.audit__alert-text {
  margin-right: 8px;
}

.audit__panel {
  padding: 4px 4px 12px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell__time {
  color: var(--bh-color-text-secondary);
  font-size: 13px;
}

.cell__detail {
  color: var(--bh-color-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.cell__muted {
  color: var(--bh-color-text-muted);
}

.audit__code {
  color: var(--bh-color-text-muted);
  font-family: var(--bh-font-mono);
  font-size: 11px;
}

.audit__code--target {
  color: var(--bh-color-text-secondary);
  font-size: 12px;
}

.audit__empty {
  padding: 24px 0 32px;
}

.audit__pager {
  display: flex;
  justify-content: flex-end;
  padding: 12px 12px 0;
}

@media (width <= 959px) {
  .audit__head {
    flex-direction: column;
  }

  .audit__actions {
    width: 100%;
  }

  .audit__filter {
    flex: 1;
  }
}
</style>
