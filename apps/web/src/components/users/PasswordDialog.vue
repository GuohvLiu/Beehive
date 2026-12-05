<template>
  <el-dialog
    v-model="visible"
    :title="t('password.title')"
    width="420px"
    :close-on-click-modal="false"
    align-center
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
        class="password__alert"
      />

      <el-form-item :label="t('password.current')" prop="currentPassword">
        <el-input
          v-model="form.currentPassword"
          type="password"
          show-password
          :placeholder="t('password.currentPlaceholder')"
          :maxlength="USER_LIMITS.password"
          autocomplete="current-password"
        />
      </el-form-item>

      <el-form-item :label="t('password.next')" prop="newPassword">
        <el-input
          v-model="form.newPassword"
          type="password"
          show-password
          :placeholder="t('password.nextPlaceholder')"
          :maxlength="USER_LIMITS.password"
          autocomplete="new-password"
        />
      </el-form-item>

      <el-form-item :label="t('password.confirm')" prop="confirm">
        <el-input
          v-model="form.confirm"
          type="password"
          show-password
          :placeholder="t('password.confirmPlaceholder')"
          :maxlength="USER_LIMITS.password"
          autocomplete="new-password"
        />
      </el-form-item>

      <p class="password__hint">{{ t('password.hint') }}</p>
    </el-form>

    <template #footer>
      <div class="password__footer">
        <el-button @click="visible = false">{{ t('password.actions.cancel') }}</el-button>
        <el-button type="primary" :loading="pending" @click="submit">
          {{ pending ? t('password.actions.saving') : t('password.actions.save') }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FormInstance, FormRules } from 'element-plus'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { changePassword, USER_LIMITS } from '@/api/users'
import { showMessage } from '@/utils/feedback'

const visible = defineModel<boolean>({ required: true })
const { t } = useI18n()

const formRef = ref<FormInstance>()
const pending = ref(false)
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const form = reactive({
  currentPassword: '',
  newPassword: '',
  confirm: '',
})

const rules = computed<FormRules>(() => ({
  currentPassword: [{ required: true, message: t('password.error.current'), trigger: 'blur' }],
  newPassword: [
    {
      min: USER_LIMITS.minPassword,
      max: USER_LIMITS.password,
      message: t('password.error.length', { min: USER_LIMITS.minPassword }),
      trigger: 'blur',
    },
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
        if (value === form.currentPassword) callback(new Error(t('password.error.same')))
        else callback()
      },
      trigger: 'blur',
    },
  ],
  confirm: [
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
        if (value !== form.newPassword) callback(new Error(t('password.error.confirm')))
        else callback()
      },
      trigger: 'blur',
    },
  ],
}))

const errorText = computed(() => {
  if (errorCode.value === null) return ''
  return t(errorMessageKey(errorCode.value), errorDetail.value)
})

// 打开时清空，关闭后不留上一次的输入
watch(visible, (open) => {
  if (!open) return
  form.currentPassword = ''
  form.newPassword = ''
  form.confirm = ''
  errorCode.value = null
  errorDetail.value = {}
  formRef.value?.clearValidate()
})

async function submit() {
  if (pending.value) return

  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  errorCode.value = null
  pending.value = true

  try {
    await changePassword({
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    })
    showMessage(t('password.saved'), 'success')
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
.password__alert {
  margin-bottom: 16px;
}

.password__hint {
  margin-top: 4px;
  padding: 8px 10px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-surface-muted);
  color: var(--bh-color-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.password__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
