<template>
  <el-tooltip :content="switchHint" placement="bottom">
    <IconButton :label="switchHint" @click="toggle">
      <span class="lang-button__mark">{{ localeMeta[nextLocale].mark }}</span>
    </IconButton>
  </el-tooltip>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import IconButton from '@/components/ui/IconButton.vue'
import { APP_LOCALES, localeMeta, type AppLocale } from '@/config/locale'
import { useAppLocale } from '@/composables/useAppLocale'

const { t, locale, setLocale } = useAppLocale()

// 按钮上写的是点一下会切到哪门语言，按 APP_LOCALES 的顺序取下一个
const nextLocale = computed<AppLocale>(() => {
  const index = APP_LOCALES.indexOf(locale.value)
  return APP_LOCALES[(index + 1) % APP_LOCALES.length]
})

const switchHint = computed(() =>
  t('nav.switchTo', { language: localeMeta[nextLocale.value].label }),
)

function toggle(): void {
  setLocale(nextLocale.value)
}
</script>

<style scoped lang="less">
.lang-button__mark {
  font-size: 13px;
  letter-spacing: 0.02em;
}
</style>
