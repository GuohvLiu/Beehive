<template>
  <div class="accounts">
    <header class="accounts__head">
      <div class="accounts__intro">
        <h1 class="accounts__title">{{ t('accounts.title') }}</h1>
        <p class="accounts__desc">{{ t('accounts.description') }}</p>
      </div>

      <div class="accounts__actions">
        <el-button :loading="loading" @click="load">
          <el-icon class="accounts__icon"><Refresh /></el-icon>
          {{ t('accounts.refresh') }}
        </el-button>
        <el-button type="primary" @click="createVisible = true">
          <el-icon class="accounts__icon"><Plus /></el-icon>
          {{ t('users.createEntry') }}
        </el-button>
      </div>
    </header>

    <el-alert v-if="errorText" type="error" :closable="false" show-icon class="accounts__alert">
      <template #title>
        <span class="accounts__alert-text">{{ errorText }}</span>
        <el-button link type="primary" @click="load">{{ t('common.retry') }}</el-button>
      </template>
    </el-alert>

    <section class="accounts__panel">
      <el-table v-loading="loading" :data="users" row-key="id" class="accounts__table">
        <el-table-column :label="t('accounts.columns.username')" min-width="180">
          <template #default="{ row }">
            <div class="cell">
              <span class="cell__name">{{ row.username }}</span>
              <span v-if="row.id === auth.user?.id" class="cell__self">
                {{ t('accounts.current') }}
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column :label="t('accounts.columns.role')" width="120">
          <template #default="{ row }">
            <el-tag size="small" :type="row.role === 'admin' ? 'warning' : 'info'" effect="plain">
              {{ t(`auth.role.${row.role}`) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column :label="t('accounts.columns.status')" width="110">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="row.status === 'active' ? 'success' : 'danger'"
              effect="light"
            >
              {{ t(`accounts.status.${row.status}`) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column :label="t('accounts.columns.createdAt')" width="160">
          <template #default="{ row }">
            <span class="cell__time">{{ formatDate(row.createdAt, locale) }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="t('accounts.columns.lastLoginAt')" width="160">
          <template #default="{ row }">
            <span class="cell__time">
              {{ row.lastLoginAt ? formatDate(row.lastLoginAt, locale) : t('accounts.never') }}
            </span>
          </template>
        </el-table-column>

        <el-table-column :label="t('accounts.columns.actions')" width="170" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <template v-if="row.role !== 'admin'">
                <el-button
                  v-if="row.status === 'active'"
                  link
                  @click="toggleStatus(row as ManagedUser)"
                >
                  {{ t('accounts.actions.disable') }}
                </el-button>
                <el-button v-else link type="primary" @click="toggleStatus(row as ManagedUser)">
                  {{ t('accounts.actions.enable') }}
                </el-button>
                <el-button link type="danger" @click="removeRow(row as ManagedUser)">
                  {{ t('accounts.actions.delete') }}
                </el-button>
              </template>
              <span v-else class="cell__muted">{{ t('accounts.locked') }}</span>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="!loading && users.length === 0" class="accounts__empty">
        <el-empty :description="t('accounts.empty')" :image-size="96" />
      </div>
    </section>

    <CreateUserDialog v-model="createVisible" @created="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessageBox } from 'element-plus'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { listUsers, removeUser, setUserStatus, type ManagedUser } from '@/api/users'
import { Plus, Refresh } from '@/components/icons'
import CreateUserDialog from '@/components/users/CreateUserDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { showMessage } from '@/utils/feedback'
import { formatDate } from '@/utils/format'

const { t, locale } = useI18n()
const auth = useAuthStore()

const users = ref<ManagedUser[]>([])
const loading = ref(false)
const createVisible = ref(false)
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const errorText = computed(() => {
  if (errorCode.value === null) return ''
  return t(errorMessageKey(errorCode.value), errorDetail.value)
})

function notifyError(error: unknown) {
  const code = error instanceof ApiError ? error.code : NETWORK_ERROR
  const detail = error instanceof ApiError ? error.detail : {}
  showMessage(t(errorMessageKey(code), detail), 'error')
}

async function load() {
  loading.value = true
  errorCode.value = null
  try {
    const data = await listUsers()
    users.value = data.users
  } catch (error) {
    errorCode.value = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorDetail.value = error instanceof ApiError ? error.detail : {}
  } finally {
    loading.value = false
  }
}

async function toggleStatus(user: ManagedUser) {
  const next = user.status === 'active' ? 'disabled' : 'active'
  const confirmText =
    next === 'disabled'
      ? t('accounts.confirm.disable', { username: user.username })
      : t('accounts.confirm.enable', { username: user.username })

  try {
    await ElMessageBox.confirm(confirmText, t('accounts.confirm.title'), {
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel'),
      type: 'warning',
    })
  } catch {
    return
  }

  try {
    await setUserStatus(user.id, next)
    showMessage(
      next === 'disabled'
        ? t('accounts.disabled', { username: user.username })
        : t('accounts.enabled', { username: user.username }),
      'success',
    )
    await load()
  } catch (error) {
    notifyError(error)
  }
}

async function removeRow(user: ManagedUser) {
  try {
    await ElMessageBox.confirm(
      t('accounts.confirm.delete', { username: user.username }),
      t('accounts.confirm.title'),
      {
        confirmButtonText: t('common.delete'),
        cancelButtonText: t('common.cancel'),
        type: 'warning',
      },
    )
  } catch {
    return
  }

  try {
    await removeUser(user.id)
    showMessage(t('accounts.deleted', { username: user.username }), 'success')
    await load()
  } catch (error) {
    notifyError(error)
  }
}

onMounted(load)
</script>

<style scoped lang="less">
.accounts {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.accounts__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.accounts__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.accounts__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.accounts__actions {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}

.accounts__icon {
  margin-right: 6px;
}

.accounts__alert-text {
  margin-right: 8px;
}

.accounts__panel {
  padding: 4px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cell__name {
  font-weight: 500;
}

.cell__self {
  padding: 1px 6px;
  border-radius: 999px;
  background-color: var(--bh-color-primary-soft);
  color: var(--bh-color-primary-strong);
  font-size: 11px;
}

.cell__time {
  color: var(--bh-color-text-secondary);
  font-size: 13px;
}

.cell__muted {
  color: var(--bh-color-text-muted);
  font-size: 13px;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.accounts__empty {
  padding: 24px 0 32px;
}

@media (width <= 959px) {
  .accounts__head {
    flex-direction: column;
  }

  .accounts__actions {
    width: 100%;
  }
}
</style>
