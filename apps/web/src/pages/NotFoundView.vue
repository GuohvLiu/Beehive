<template>
  <div class="not-found">
    <p class="not-found__code">404</p>
    <h1 class="not-found__title">{{ t('notFound.title') }}</h1>
    <p class="not-found__desc">{{ t('notFound.description') }}</p>
    <RouterLink class="not-found__action" to="/">{{ t('notFound.backHome') }}</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

const { t } = useI18n()
</script>

<style scoped lang="less">
.not-found {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 80px 24px;
  text-align: center;
}

.not-found__code {
  color: var(--bh-color-primary-strong);
  font-family: var(--bh-font-mono);
  font-size: 64px;
  line-height: 1;
}

.not-found__title {
  font-size: var(--bh-font-size-xl);
}

.not-found__desc {
  max-width: 460px;
  margin-top: 12px;
}

.not-found__action {
  display: inline-flex;
  align-items: center;
  height: 40px;
  margin-top: 28px;
  padding-inline: 20px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-primary);
  color: var(--bh-color-primary-contrast);
  font-size: var(--bh-font-size-sm);

  &:hover {
    background-color: var(--bh-color-primary-hover);
    color: var(--bh-color-primary-contrast);
  }
}
</style>
