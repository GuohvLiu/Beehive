<template>
  <div class="projects">
    <header class="projects__head">
      <div class="projects__intro">
        <h1 class="projects__title">{{ t('projects.title') }}</h1>
        <p class="projects__desc">{{ t('projects.description') }}</p>
      </div>

      <el-button type="primary" @click="openCreate">
        <el-icon class="projects__icon"><Plus /></el-icon>
        {{ t('projects.actions.create') }}
      </el-button>
    </header>

    <div class="projects__toolbar">
      <el-input
        v-model="keyword"
        class="projects__search"
        :placeholder="t('projects.searchPlaceholder')"
        clearable
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>

      <el-segmented v-model="statusFilter" :options="statusOptions" />
    </div>

    <el-alert v-if="errorText" type="error" :closable="false" show-icon class="projects__alert">
      <template #title>
        <span class="projects__alert-text">{{ errorText }}</span>
        <el-button link type="primary" @click="reload">{{ t('common.retry') }}</el-button>
      </template>
    </el-alert>

    <section class="projects__panel">
      <el-table
        v-loading="store.loading"
        :data="visible"
        :empty-text="t('common.loading')"
        row-key="id"
        class="projects__table"
      >
        <el-table-column :label="t('projects.columns.name')" min-width="200">
          <template #default="{ row }">
            <div class="cell">
              <span class="cell__name">{{ row.name }}</span>
              <code class="cell__slug">{{ row.slug }}</code>
            </div>
          </template>
        </el-table-column>

        <el-table-column :label="t('projects.columns.features')" min-width="220">
          <template #default="{ row }">
            <div class="cell cell--tags">
              <el-tag
                v-for="item in row.features.slice(0, 3)"
                :key="item"
                size="small"
                type="info"
                effect="plain"
              >
                {{ item }}
              </el-tag>
              <span v-if="row.features.length > 3" class="cell__more">
                {{ t('projects.featureMore', { count: row.features.length - 3 }) }}
              </span>
              <span v-if="row.features.length === 0" class="cell__muted">—</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column :label="t('projects.columns.status')" width="110">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="row.status === 'active' ? 'success' : 'warning'"
              effect="light"
            >
              {{ t(`projects.status.${row.status}`) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column :label="t('projects.columns.updatedAt')" width="150">
          <template #default="{ row }">
            <span class="cell__time">{{ formatDate(row.updatedAt, locale) }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('projects.columns.actions')" width="188" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="openEdit(row as Project)">
                {{ t('projects.actions.edit') }}
              </el-button>
              <el-button v-if="row.status === 'active'" link @click="archiveRow(row as Project)">
                {{ t('projects.actions.archive') }}
              </el-button>
              <el-button v-else link @click="restoreRow(row as Project)">
                {{ t('projects.actions.restore') }}
              </el-button>
              <el-button link type="danger" @click="deleteRow(row as Project)">
                {{ t('projects.actions.delete') }}
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="!store.loading && visible.length === 0" class="projects__empty">
        <el-empty :description="emptyText" :image-size="96" />
      </div>
    </section>

    <ProjectFormDialog
      v-model="formVisible"
      class="create-project"
      :project="editing"
      @saved="onSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessageBox } from 'element-plus'
import 'element-plus/es/components/message-box/style/css'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import type { Project } from '@/api/projects'
import ProjectFormDialog from '@/components/projects/ProjectFormDialog.vue'
import { Plus, Search } from '@/components/icons'
import { useProjectsStore } from '@/stores/projects'
import { formatDate } from '@/utils/format'
import { showMessage } from '@/utils/feedback'

const { t, locale } = useI18n()
const store = useProjectsStore()

const keyword = ref('')
// 与 status 字段同值，contains 判断直接比字符串，省一层映射
const statusFilter = ref('all')
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const formVisible = ref(false)
const editing = ref<Project | null>(null)

const statusOptions = computed(() => [
  { label: t('projects.status.all'), value: 'all' },
  { label: t('projects.status.active'), value: 'active' },
  { label: t('projects.status.archived'), value: 'archived' },
])

const visible = computed(() => {
  const needle = keyword.value.trim().toLowerCase()

  return store.items.filter((project) => {
    if (statusFilter.value !== 'all' && project.status !== statusFilter.value) return false
    if (!needle) return true
    return project.name.toLowerCase().includes(needle) || project.slug.includes(needle)
  })
})

const errorText = computed(() =>
  errorCode.value === null ? '' : t(errorMessageKey(errorCode.value), errorDetail.value),
)

// 一个项目都没有和筛不出来要分开说，否则用户会以为数据丢了
const emptyText = computed(() =>
  store.total === 0 ? t('projects.empty') : t('projects.emptyFiltered'),
)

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

// 行内操作失败不进列表顶部的 alert，用它自己的浮层提示，免得整页跳一下
function notifyError(error: unknown) {
  const code = error instanceof ApiError ? error.code : NETWORK_ERROR
  const detail = error instanceof ApiError ? error.detail : {}
  showMessage(t(errorMessageKey(code), detail), 'error')
}

function openCreate() {
  editing.value = null
  formVisible.value = true
}

function openEdit(project: Project) {
  editing.value = project
  formVisible.value = true
}

// saved 触发时抽屉还没关，编辑对象仍在，据此判断该报哪句
function onSaved() {
  showMessage(editing.value ? t('projects.toast.updated') : t('projects.toast.created'), 'success')
}

async function archiveRow(project: Project) {
  try {
    await store.archive(project.id)
    statusFilter.value = 'all'
    showMessage(t('projects.toast.archived'), 'success')
  } catch (error) {
    notifyError(error)
  }
}

async function restoreRow(project: Project) {
  try {
    await store.restore(project.id)
    showMessage(t('projects.toast.restored'), 'success')
  } catch (error) {
    notifyError(error)
  }
}

async function deleteRow(project: Project) {
  try {
    await ElMessageBox.confirm(
      t('projects.confirm.deleteDesc', { name: project.name }),
      t('projects.confirm.deleteTitle'),
      {
        type: 'warning',
        confirmButtonText: t('projects.actions.delete'),
        cancelButtonText: t('projects.actions.cancel'),
      },
    )
  } catch {
    // 取消不算错误
    return
  }

  try {
    await store.remove(project.id)
    showMessage(t('projects.toast.deleted'), 'success')
  } catch (error) {
    notifyError(error)
  }
}

onMounted(reload)
</script>

<style scoped lang="less">
.projects {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.projects__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.projects__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.projects__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.projects__icon {
  margin-right: 6px;
}

.projects__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.projects__search {
  max-width: 280px;
}

.projects__alert-text {
  margin-right: 8px;
}

.projects__panel {
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
  overflow: hidden;
}

.projects__table {
  width: 100%;
}

.projects__empty {
  padding: 8px 0 24px;
}

.cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell--tags {
  flex-flow: row wrap;
  align-items: center;
  gap: 6px;
}

.cell__name {
  color: var(--bh-color-text);
  font-weight: 600;
}

.cell__slug {
  color: var(--bh-color-text-muted);
  font-family: var(--bh-font-mono);
  font-size: 12px;
}

.cell__more,
.cell__muted,
.cell__time {
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

.cell__time {
  font-family: var(--bh-font-mono);
}

.row-actions {
  display: flex;
  align-items: center;
}

.row-actions :deep(.el-button + .el-button) {
  margin-left: 12px;
}

:deep(.create-project) {
  padding-left: 20px;
  padding-right: 20px;
}

@media (width <= 640px) {
  .projects__search {
    max-width: none;
    flex: 1 1 100%;
  }
}
</style>
