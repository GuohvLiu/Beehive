<template>
  <svg
    class="friend-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <!-- 博客：一支羽毛笔，笔尖往左下拖出去 -->
    <template v-if="name === 'blog'">
      <path d="M19.6 4.4c-7.3 0-11.6 4.2-11.6 10.4V17h2.2c6.2 0 9.4-4.3 9.4-12.6Z" />
      <path d="M8 17 4.2 20.9" />
      <path d="M11.2 13.6 15.8 9" />
    </template>

    <!-- 书库：摊开的双页书 -->
    <template v-else-if="name === 'book'">
      <path
        d="M4 5.8A1.8 1.8 0 0 1 5.8 4H10a2.4 2.4 0 0 1 2 1.1A2.4 2.4 0 0 1 14 4h4.2A1.8 1.8 0 0 1 20 5.8v11.6a1.6 1.6 0 0 1-1.6 1.6H14a2.4 2.4 0 0 0-2 1.1 2.4 2.4 0 0 0-2-1.1H5.6A1.6 1.6 0 0 1 4 17.4Z"
      />
      <path d="M12 5.2v14.9" />
    </template>

    <!-- 门户：一座有门洞的房子 -->
    <template v-else-if="name === 'home'">
      <path d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z" />
      <path d="M9.6 20.5v-6.2h4.8v6.2" />
    </template>

    <!-- PDF：一张纸，右上角折下来 -->
    <template v-else-if="name === 'pdf'">
      <path
        d="M17.2 20.8H6.8A1.6 1.6 0 0 1 5.2 19.2V4.8A1.6 1.6 0 0 1 6.8 3.2H13.6L18.8 8.4V19.2A1.6 1.6 0 0 1 17.2 20.8Z"
      />
      <path d="M13.4 3.4V8.6H18.6" />
    </template>

    <!-- 截图：四个取景角围住一格龟甲 -->
    <template v-else-if="name === 'turtle'">
      <path d="M4 8.4V5.6A1.6 1.6 0 0 1 5.6 4h2.8" />
      <path d="M15.6 4h2.8A1.6 1.6 0 0 1 20 5.6v2.8" />
      <path d="M20 15.6v2.8a1.6 1.6 0 0 1-1.6 1.6h-2.8" />
      <path d="M8.4 20H5.6A1.6 1.6 0 0 1 4 18.4v-2.8" />
      <rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1.1" />
    </template>
  </svg>
</template>

<script setup lang="ts">
defineProps<{ name: 'blog' | 'book' | 'pdf' | 'turtle' | 'home' }>()
</script>

<style scoped>
.friend-icon {
  width: 16px;
  height: 16px;
}
</style>
