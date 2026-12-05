<template>
  <div class="overview">
    <header class="overview__head">
      <div class="overview__intro">
        <h1 class="overview__title">{{ t('workspace.title') }}</h1>
        <p class="overview__desc">{{ t('workspace.description') }}</p>
      </div>

      <el-button :loading="refreshing" @click="reload">
        <el-icon class="overview__icon"><Refresh /></el-icon>
        {{ refreshing ? t('workspace.refreshing') : t('workspace.refresh') }}
      </el-button>
    </header>

    <el-alert v-if="errorText" type="error" :closable="false" show-icon>
      <template #title>
        <span>{{ errorText }}</span>
        <el-button link type="primary" @click="reload">{{ t('common.retry') }}</el-button>
      </template>
    </el-alert>

    <div class="overview__stats">
      <article v-for="card in stats" :key="card.key" class="stat">
        <span class="stat__label">{{ card.label }}</span>
        <strong class="stat__value">{{ card.value }}</strong>
        <span class="stat__hint">{{ card.hint }}</span>
      </article>
    </div>

    <el-alert
      v-if="expiring.length > 0"
      type="warning"
      :closable="false"
      show-icon
      :title="t('workspace.expiring', { count: expiring.length })"
    />

    <div class="overview__grid">
      <section class="panel">
        <div class="panel__head">
          <h2 class="panel__title">{{ t('workspace.recent.title') }}</h2>
          <router-link class="panel__link" :to="{ name: 'licenses' }">
            {{ t('workspace.recent.viewAll') }}
          </router-link>
        </div>

        <el-table v-if="recent.length > 0" :data="recent" row-key="id" class="panel__table">
          <el-table-column :label="t('workspace.recent.project')" min-width="170">
            <template #default="{ row }">
              <span class="cell__project">{{ row.projectName }}</span>
              <code class="cell__slug">{{ row.projectSlug }}</code>
            </template>
          </el-table-column>

          <el-table-column :label="t('workspace.recent.customer')" min-width="140">
            <template #default="{ row }">
              <span :class="{ cell__muted: !row.customer.name }">
                {{ row.customer.name || t('workspace.recent.noCustomer') }}
              </span>
            </template>
          </el-table-column>

          <el-table-column :label="t('workspace.recent.expires')" width="130">
            <template #default="{ row }">
              <span class="cell__time">{{ expiresText(row as License) }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="t('workspace.recent.status')" width="100">
            <template #default="{ row }">
              <el-tag
                size="small"
                :type="row.status === 'active' ? 'success' : 'info'"
                effect="light"
              >
                {{ statusText(row as License) }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column :label="t('workspace.recent.issuedAt')" width="150">
            <template #default="{ row }">
              <span class="cell__time">{{ formatDate(row.issuedAt, locale) }}</span>
            </template>
          </el-table-column>
        </el-table>

        <el-empty v-else :image-size="88" :description="t('workspace.recent.empty')">
          <el-button type="primary" @click="goProjects">
            {{ t('workspace.recent.emptyAction') }}
          </el-button>
        </el-empty>
      </section>

      <section class="panel">
        <div class="panel__head">
          <h2 class="panel__title">{{ t('workspace.actions.title') }}</h2>
        </div>

        <nav class="actions">
          <router-link
            v-for="item in actions"
            :key="item.name"
            class="action"
            :to="{ name: item.name }"
          >
            <el-icon class="action__icon"><component :is="item.icon" /></el-icon>
            <span class="action__body">
              <span class="action__label">{{ item.label }}</span>
              <span class="action__hint">{{ item.hint }}</span>
            </span>
          </router-link>
        </nav>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import type { License } from '@/api/licenses'
import { Folder, Key, Refresh, Tickets, Timer } from '@/components/icons'
import { useLicensesStore } from '@/stores/licenses'
import { useProjectsStore } from '@/stores/projects'
import { formatDate } from '@/utils/format'

const { t, locale } = useI18n()
const router = useRouter()
const projects = useProjectsStore()
const licenses = useLicensesStore()

const refreshing = ref(false)
const errorText = ref('')

const DAY = 24 * 60 * 60 * 1000
// 30 天是商务上最常用的续签提前量，再长就只是普通有效期
const EXPIRING_WINDOW = 30 * DAY

const expiring = computed(() =>
  licenses.active.filter(
    (item) =>
      item.expiresAt !== null &&
      item.expiresAt > Date.now() &&
      item.expiresAt - Date.now() <= EXPIRING_WINDOW,
  ),
)

// 后端按创建时间倒序给，这里按签发时间再排一次，只留最近五条
const recent = computed(() =>
  [...licenses.items].sort((left, right) => right.issuedAt - left.issuedAt).slice(0, 5),
)

const stats = computed(() => [
  {
    key: 'projects',
    label: t('workspace.stats.projects'),
    value: projects.total,
    hint: t('workspace.stats.projectsHint', {
      active: projects.active.length,
      archived: projects.archived.length,
    }),
  },
  {
    key: 'licenses',
    label: t('workspace.stats.licenses'),
    value: licenses.total,
    hint: t('workspace.stats.licensesHint'),
  },
  {
    key: 'active',
    label: t('workspace.stats.active'),
    value: licenses.active.length,
    hint: t('workspace.stats.activeHint'),
  },
  {
    key: 'expiring',
    label: t('workspace.stats.expiring'),
    value: expiring.value.length,
    hint: t('workspace.stats.expiringHint'),
  },
])

const actions = computed(() => [
  {
    name: 'projects',
    icon: Folder,
    label: t('workspace.actions.projects'),
    hint: t('workspace.actions.projectsHint'),
  },
  {
    name: 'license-issue',
    icon: Key,
    label: t('workspace.actions.issue'),
    hint: t('workspace.actions.issueHint'),
  },
  {
    name: 'licenses',
    icon: Tickets,
    label: t('workspace.actions.list'),
    hint: t('workspace.actions.listHint'),
  },
  {
    name: 'time-check',
    icon: Timer,
    label: t('workspace.actions.time'),
    hint: t('workspace.actions.timeHint'),
  },
])

function expiresText(license: License): string {
  return license.expiresAt === null
    ? t('workspace.recent.never')
    : formatDate(license.expiresAt, locale.value, { dateStyle: 'medium' })
}

function statusText(license: License): string {
  return license.status === 'active' ? t('workspace.status.active') : t('workspace.status.revoked')
}

function goProjects() {
  void router.push({ name: 'projects' })
}

async function reload() {
  refreshing.value = true
  errorText.value = ''
  try {
    await Promise.all([projects.load(true), licenses.load(true)])
  } catch (error) {
    const code = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorText.value = t(errorMessageKey(code), error instanceof ApiError ? error.detail : {})
  } finally {
    refreshing.value = false
  }
}

onMounted(() => {
  void reload()
})
</script>

<style scoped lang="less">
.overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.overview__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.overview__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.overview__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.overview__icon {
  margin-right: 6px;
}

.overview__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.stat__label {
  color: var(--bh-color-text-secondary);
  font-size: 12px;
}

.stat__value {
  font-family: var(--bh-font-mono);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
}

.stat__hint {
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

.overview__grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
}

.panel {
  padding: 20px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.panel__title {
  font-size: var(--bh-font-size-lg);
}

.panel__link {
  color: var(--bh-color-primary-strong);
  font-size: 13px;
}

.cell__project {
  display: block;
  font-weight: 600;
}

.cell__slug {
  color: var(--bh-color-text-muted);
  font-family: var(--bh-font-mono);
  font-size: 12px;
}

.cell__time {
  color: var(--bh-color-text-secondary);
  font-family: var(--bh-font-mono);
  font-size: 13px;
}

.cell__muted {
  color: var(--bh-color-text-muted);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.action {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-surface-muted);
  transition: box-shadow var(--bh-transition);
}

.action:hover {
  box-shadow: inset 3px 0 0 var(--bh-color-primary);
}

.action__icon {
  color: var(--bh-color-primary-strong);
  font-size: 18px;
}

.action__body {
  display: flex;
  flex-direction: column;
}

.action__label {
  font-size: 14px;
  font-weight: 600;
}

.action__hint {
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

@media (width <= 959px) {
  .overview__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .overview__grid {
    grid-template-columns: 1fr;
  }
}

@media (width <= 639px) {
  .overview__stats {
    grid-template-columns: 1fr;
  }
}
</style>
