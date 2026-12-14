<template>
  <aside class="sidebar" :class="{ 'sidebar--drawer': props.inDrawer }">
    <div class="sidebar__head">
      <RouterLink
        class="sidebar__brand"
        :to="{ name: 'overview' }"
        :aria-label="t('common.appName')"
      >
        <img class="sidebar__logo" src="/favicon.svg?v=20261204" :alt="t('common.appName')" />
        <span class="sidebar__name">{{ t('common.appName') }}</span>
      </RouterLink>

      <IconButton flush :label="t('nav.collapseSidebar')" @click="emit('toggle')">
        <el-icon><PanelLeft /></el-icon>
      </IconButton>
    </div>

    <nav class="sidebar__nav">
      <RouterLink
        v-for="item in visibleItems"
        :key="item.routeName"
        :to="{ name: item.routeName }"
        class="sidebar__link"
        exact-active-class="sidebar__link--active"
      >
        <el-icon class="sidebar__icon"><component :is="item.icon" /></el-icon>
        <span>{{ t(item.labelKey) }}</span>
      </RouterLink>
    </nav>

    <a class="sidebar__footer__a" :href="siteConfig.blog" target="_blank">Power By Guohv</a>

    <nav class="sidebar__friends">
      <span class="sidebar__friends__label">{{ t('footer.friends') }}</span>
      <template v-for="friend in friendLinks" :key="friend.url">
        <span aria-hidden="true">·</span>
        <a :href="friend.url" target="_blank" rel="noreferrer">{{ friend.name }}</a>
      </template>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { PanelLeft } from '@/components/icons'
import IconButton from '@/components/ui/IconButton.vue'
import { menuItems } from '@/config/menu'
import { friendLinks, siteConfig } from '@/config/site'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const auth = useAuthStore()
const props = defineProps<{ inDrawer?: boolean }>()
const emit = defineEmits<{ toggle: [] }>()

// 只读账号看不到账号、审计、运维这三个入口
const visibleItems = computed(() =>
  menuItems.filter((item) => !item.adminOnly || auth.user?.role === 'admin'),
)
</script>

<style scoped lang="less">
.sidebar {
  display: flex;
  width: var(--bh-sidebar-width);
  height: 100%;
  flex-direction: column;
  padding: 0 12px 16px;
  border-right: 1px solid var(--bh-color-border);
  background-color: var(--bh-color-surface);
}

/* 顶栏高 56，牌子这一行跟着它走，右边面包屑才不会和左边差半个字高 */
.sidebar__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: var(--bh-header-height);
}

.sidebar__brand {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding-inline: 6px;
  border-radius: var(--bh-radius-sm);
  transition: background-color var(--bh-transition);
}

.sidebar__brand:hover {
  background-color: var(--bh-color-surface-muted);
}

.sidebar__logo {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.sidebar__name {
  overflow: hidden;
  color: var(--bh-color-text);
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sidebar__nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
}

.sidebar__link {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding-inline: 10px;
  border-radius: var(--bh-radius-sm);
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
  transition:
    background-color var(--bh-transition),
    color var(--bh-transition);
}

.sidebar__link:hover {
  background-color: var(--bh-color-surface-muted);
  color: var(--bh-color-text);
}

.sidebar__link--active {
  background-color: var(--bh-color-surface-muted);
  color: var(--bh-color-text);
  font-weight: 500;
}

.sidebar__icon {
  font-size: 16px;
}

.sidebar__footer__a {
  padding-inline: 10px;
  color: var(--bh-color-text-muted);
  font-family: var(--bh-font-mono);
  font-size: 12px;
}

.sidebar__footer__a:hover {
  color: var(--bh-color-primary);
}

.sidebar__friends {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 3px;
  padding: 2px 10px 0;
  color: var(--bh-color-text-muted);
  font-family: var(--bh-font-mono);
  font-size: 10.5px;
  line-height: 1.6;
}

.sidebar__friends__label {
  opacity: 0.6;
}

.sidebar__friends span[aria-hidden='true'] {
  opacity: 0.4;
}

.sidebar__friends a {
  color: var(--bh-color-text-muted);
  text-decoration: none;
  transition: color var(--bh-transition);
}

.sidebar__friends a:hover {
  color: var(--bh-color-primary);
}

.sidebar--drawer {
  width: 100%;
  height: 100%;
  border-right: none;
}
</style>
