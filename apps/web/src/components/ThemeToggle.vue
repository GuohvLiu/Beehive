<template>
  <el-tooltip :content="t('nav.theme')" placement="bottom" :show-after="400">
    <IconButton :label="t('nav.theme')" @click="toggleTheme">
      <el-icon>
        <Sunny v-if="!isDark" />
        <Moon v-else />
      </el-icon>
    </IconButton>
  </el-tooltip>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Moon, Sunny } from '@/components/icons'
import IconButton from '@/components/ui/IconButton.vue'
import { useAppTheme } from '@/composables/useAppTheme'

const { t } = useI18n()
const { isDark, toggleTheme } = useAppTheme()
</script>
