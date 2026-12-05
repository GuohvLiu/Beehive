<template>
  <div class="app-shell" :class="{ 'app-shell--collapsed': collapsed }">
    <div v-if="!isCompact" class="app-shell__aside" :inert="collapsed">
      <AppSidebar @toggle="collapsed = !collapsed" />
    </div>

    <div class="app-shell__main">
      <AppHeader
        :collapsed="collapsed"
        :compact="isCompact"
        @toggle-menu="drawerVisible = true"
        @toggle-sidebar="collapsed = !collapsed"
      />

      <main class="app-shell__content">
        <RouterView />
      </main>
    </div>

    <el-drawer
      v-if="isCompact"
      v-model="drawerVisible"
      direction="ltr"
      size="var(--bh-sidebar-width)"
      :with-header="false"
      :append-to-body="false"
    >
      <AppSidebar in-drawer @toggle="drawerVisible = false" />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import { useMediaQuery } from '@/composables/useMediaQuery'

const COLLAPSE_KEY = 'beehive.sidebar.collapsed'

const isCompact = useMediaQuery('(max-width: 959px)')
const drawerVisible = ref(false)
const route = useRoute()

// 收起状态记在浏览器里，刷新和下次打开都保持
const collapsed = ref(localStorage.getItem(COLLAPSE_KEY) === '1')

watch(collapsed, (value) => {
  localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0')
})

// 抽屉里点完菜单，路由一变就收起，否则会挡住刚打开的页面
watch(
  () => route.fullPath,
  () => {
    drawerVisible.value = false
  },
)
</script>

<style scoped lang="less">
.app-shell {
  display: flex;
  min-height: 100vh;
}

.app-shell__aside {
  position: sticky;
  top: 0;
  flex: 0 0 auto;
  width: var(--bh-sidebar-width);
  height: 100vh;
  overflow: hidden;
  transition: width var(--bh-transition);
}

.app-shell--collapsed .app-shell__aside {
  width: 0;
}

.app-shell__main {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  flex-direction: column;
}

.app-shell__content {
  flex: 1;
  padding: 24px;
}

.app-shell :deep(.el-drawer__body) {
  padding: 0;
}

@media (width <= 959px) {
  .app-shell__content {
    padding: 16px;
  }
}
</style>
