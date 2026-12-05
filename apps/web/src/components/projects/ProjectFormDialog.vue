<template>
  <el-drawer
    v-model="visible"
    :title="isEdit ? t('projects.form.editTitle') : t('projects.form.createTitle')"
    direction="rtl"
    :size="drawerSize"
    :close-on-click-modal="false"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      @submit.prevent="submit"
    >
      <el-alert
        v-if="errorText"
        :title="errorText"
        type="error"
        :closable="false"
        show-icon
        class="form__alert"
      />

      <el-form-item :label="t('projects.form.name')" prop="name">
        <el-input
          v-model="form.name"
          :placeholder="t('projects.form.namePlaceholder')"
          :maxlength="PROJECT_LIMITS.name"
          show-word-limit
        />
      </el-form-item>

      <el-form-item :label="t('projects.form.slug')" prop="slug">
        <el-input
          v-model="form.slug"
          :placeholder="t('projects.form.slugPlaceholder')"
          :maxlength="PROJECT_LIMITS.slug"
          :disabled="isEdit"
        />
        <p class="form__hint">{{ t('projects.form.slugHint') }}</p>
      </el-form-item>

      <el-form-item :label="t('projects.form.description')" prop="description">
        <el-input
          v-model="form.description"
          type="textarea"
          :rows="4"
          :placeholder="t('projects.form.descriptionPlaceholder')"
          :maxlength="PROJECT_LIMITS.description"
          show-word-limit
        />
      </el-form-item>

      <el-form-item :label="t('projects.form.features')">
        <el-select
          v-model="form.features"
          multiple
          filterable
          allow-create
          default-first-option
          :reserve-keyword="false"
          class="form__features"
          :placeholder="t('projects.form.featuresPlaceholder', { max: PROJECT_LIMITS.features })"
        />
        <p class="form__hint">
          {{
            t('projects.form.featuresHint', {
              maxLength: PROJECT_LIMITS.featureLength,
            })
          }}
        </p>
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="form__footer">
        <el-button @click="visible = false">{{ t('projects.actions.cancel') }}</el-button>
        <el-button type="primary" :loading="pending" @click="submit">
          {{ pending ? t('projects.actions.saving') : t('projects.actions.save') }}
        </el-button>
      </div>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FormInstance, FormRules } from 'element-plus'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { PROJECT_LIMITS, SLUG_PATTERN, type Project } from '@/api/projects'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { useProjectsStore } from '@/stores/projects'

const props = defineProps<{ project: Project | null }>()
const emit = defineEmits<{ saved: [project: Project] }>()
const visible = defineModel<boolean>({ required: true })

const { t } = useI18n()
const store = useProjectsStore()
const isNarrow = useMediaQuery('(max-width: 640px)')

const formRef = ref<FormInstance>()
const pending = ref(false)
// 表单自己发现的问题（比如功能项超长）和后端返回的码分开存，展示时前者优先
const localError = ref('')
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const form = reactive({
  name: '',
  slug: '',
  description: '',
  features: [] as string[],
})

const isEdit = computed(() => props.project !== null)
const drawerSize = computed(() => (isNarrow.value ? '100%' : '480px'))

const rules = computed<FormRules>(() => ({
  name: [
    {
      required: true,
      message: t('projects.error.name', { max: PROJECT_LIMITS.name }),
      trigger: 'blur',
    },
    {
      max: PROJECT_LIMITS.name,
      message: t('projects.error.name', { max: PROJECT_LIMITS.name }),
      trigger: 'blur',
    },
  ],
  slug: [
    {
      required: true,
      message: t('projects.error.slug', { min: 2, max: PROJECT_LIMITS.slug }),
      trigger: 'blur',
    },
    {
      pattern: SLUG_PATTERN,
      message: t('projects.error.slug', { min: 2, max: PROJECT_LIMITS.slug }),
      trigger: 'blur',
    },
  ],
  description: [
    {
      max: PROJECT_LIMITS.description,
      message: t('projects.error.description', { max: PROJECT_LIMITS.description }),
      trigger: 'blur',
    },
  ],
}))

const errorText = computed(() => {
  if (localError.value) return localError.value
  if (errorCode.value === null) return ''
  return t(errorMessageKey(errorCode.value), errorDetail.value)
})

// 每次打开都从 props 重新灌一遍，避免上一次的残留跟着进来
function reset() {
  const project = props.project
  form.name = project?.name ?? ''
  form.slug = project?.slug ?? ''
  form.description = project?.description ?? ''
  form.features = project ? [...project.features] : []
  localError.value = ''
  errorCode.value = null
  errorDetail.value = {}
  formRef.value?.clearValidate()
}

watch(visible, (open) => {
  if (open) reset()
})

function cleanFeatures(): string[] | null {
  const kept: string[] = []

  for (const item of form.features) {
    const value = item.trim()
    if (!value || value.length > PROJECT_LIMITS.featureLength) return null
    if (!kept.includes(value)) kept.push(value)
  }

  return kept.length > PROJECT_LIMITS.features ? null : kept
}

async function submit() {
  if (pending.value) return

  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  localError.value = ''
  errorCode.value = null

  // el-select 造出来的标签没有长度约束，这里兜一道
  const features = cleanFeatures()
  if (features === null) {
    localError.value = t('projects.error.feature', {
      max: PROJECT_LIMITS.features,
      maxLength: PROJECT_LIMITS.featureLength,
    })
    return
  }

  pending.value = true
  try {
    const detail = { name: form.name, description: form.description, features }
    const saved = props.project
      ? await store.update(props.project.id, detail)
      : await store.create({ ...detail, slug: form.slug })

    emit('saved', saved)
    visible.value = false
  } catch (error) {
    errorCode.value = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorDetail.value = error instanceof ApiError ? error.detail : {}
  } finally {
    pending.value = false
  }
}
</script>

<style scoped lang="less">
.form__alert {
  margin-bottom: 16px;
}

.form__hint {
  margin-top: 6px;
  color: var(--bh-color-text-muted);
  font-size: 12px;
  line-height: 1.5;
}

.form__features {
  width: 100%;
}

.form__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
