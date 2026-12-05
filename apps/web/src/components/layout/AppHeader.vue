<template>
  <header class="app-header">
    <div class="app-header__lead">
      <div v-if="props.collapsed || props.compact" class="app-header__pill">
        <RouterLink
          class="app-header__logo"
          :to="{ name: 'overview' }"
          :aria-label="t('common.appName')"
        >
          <img src="/favicon.svg?v=20261204" :alt="t('common.appName')" />
        </RouterLink>
        <IconButton flush :label="toggleLabel" @click="onToggle">
          <el-icon><PanelLeft /></el-icon>
        </IconButton>
      </div>

      <nav class="app-header__crumbs">
        <RouterLink class="app-header__crumb" :to="{ name: 'overview' }">
          {{ t('common.appName') }}
        </RouterLink>
        <span class="app-header__divider">/</span>
        <h1 class="app-header__current">{{ t(route.meta.titleKey ?? 'common.appName') }}</h1>
      </nav>
    </div>

    <div class="app-header__tools">
      <LangSwitcher />
      <ThemeToggle />

      <el-dropdown v-if="auth.user" trigger="click" placement="bottom-end" @command="handleCommand">
        <button class="app-header__user" type="button">
          <span class="app-header__avatar">{{ initial }}</span>
          <span class="app-header__name">{{ auth.user.username }}</span>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item disabled>{{ roleText }}</el-dropdown-item>
            <el-dropdown-item divided command="change-password">
              {{ t('password.entry') }}
            </el-dropdown-item>
            <el-dropdown-item v-if="isAdmin" command="create-user">
              {{ t('users.createEntry') }}
            </el-dropdown-item>
            <el-dropdown-item divided command="logout">{{ t('auth.signOut') }}</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <CreateUserDialog v-if="isAdmin" v-model="createUserVisible" />
    <PasswordDialog v-model="passwordVisible" />
  </header>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { PanelLeft } from '@/components/icons'
import LangSwitcher from '@/components/LangSwitcher.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import IconButton from '@/components/ui/IconButton.vue'
import CreateUserDialog from '@/components/users/CreateUserDialog.vue'
import PasswordDialog from '@/components/users/PasswordDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { showMessage } from '@/utils/feedback'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const props = defineProps<{ collapsed?: boolean; compact?: boolean }>()
const emit = defineEmits<{ 'toggle-menu': []; 'toggle-sidebar': [] }>()

const toggleLabel = computed(() => {
  if (props.compact) return t('nav.menu')
  return props.collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')
})

function onToggle() {
  if (props.compact) {
    emit('toggle-menu')
    return
  }
  emit('toggle-sidebar')
}

const initial = computed(() => auth.user?.username.slice(0, 1).toUpperCase() ?? '?')

// 菜单里只给管理员露出创建入口，只读账号看不到这一项，组件也不会挂载
const isAdmin = computed(() => auth.user?.role === 'admin')
const createUserVisible = ref(false)
const passwordVisible = ref(false)

const roleText = computed(() => {
  return auth.user?.role === 'admin' ? t('auth.role.admin') : t('auth.role.viewer')
})

async function handleCommand(command: string | number | object) {
  if (command === 'create-user') {
    createUserVisible.value = true
    return
  }

  if (command === 'change-password') {
    passwordVisible.value = true
    return
  }

  if (command !== 'logout') return

  await auth.logout()
  showMessage(t('auth.signedOut'), 'success')
  await router.replace({ name: 'login' })
}
</script>

<style scoped lang="less">
.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: var(--bh-header-height);
  padding-inline: 24px;
  border-bottom: 1px solid var(--bh-color-border);
  background-color: var(--bh-color-surface);
}

.app-header__lead {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.app-header__pill {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
  height: 34px;
  padding: 0 3px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-sm);
}

.app-header__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--bh-radius-sm);
  transition: background-color var(--bh-transition);
}

.app-header__logo:hover {
  background-color: var(--bh-color-surface-muted);
}

.app-header__logo img {
  width: 20px;
  height: 20px;
}

.app-header__crumbs {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  line-height: 20px;
}

.app-header__crumb {
  flex-shrink: 0;
  color: var(--bh-color-text-muted);
  font-size: var(--bh-font-size-sm);
  line-height: 20px;
}

.app-header__divider {
  flex-shrink: 0;
  color: var(--bh-color-border-strong);
  font-size: 13px;
  line-height: 20px;
}

.app-header__current {
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-header__tools {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
}

.app-header__user {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 10px 0 6px;
  border: 1px solid transparent;
  border-radius: var(--bh-radius-sm);
  background-color: transparent;
  color: var(--bh-color-text);
  cursor: pointer;
  transition:
    border-color var(--bh-transition),
    background-color var(--bh-transition);
}

.app-header__user:hover {
  border-color: var(--bh-color-border);
  background-color: var(--bh-color-surface-muted);
}

.app-header__avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background-color: var(--bh-color-primary-soft);
  color: var(--bh-color-primary-strong);
  font-size: 12px;
  font-weight: 600;
}

.app-header__name {
  max-width: 120px;
  overflow: hidden;
  font-size: var(--bh-font-size-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (width <= 959px) {
  .app-header {
    padding-inline: 16px;
  }

  .app-header__name {
    display: none;
  }
}
</style>
