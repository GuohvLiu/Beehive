<template>
  <button
    class="icon-button"
    :class="{ 'icon-button--flush': props.flush }"
    type="button"
    :aria-label="props.label"
    @click="emit('click')"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
const props = defineProps<{ label: string; flush?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>

<style scoped lang="less">
.icon-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-sm);
  background-color: transparent;
  color: var(--bh-color-text-secondary);
  cursor: pointer;
  font-family: var(--bh-font-mono);
  font-size: 18px;
  line-height: 1;
  transition: var(--bh-transition);
}

.icon-button:hover {
  background-color: var(--bh-color-surface-muted);
  color: var(--bh-color-text);
}

/* 嵌在别的描边容器里时不再自带边框，避免双层线 */
.icon-button--flush {
  width: 32px;
  border-color: transparent;
}
</style>
