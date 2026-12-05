<template>
  <el-dialog
    v-model="visible"
    :title="t('users.title')"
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
        class="user__alert"
      />

      <el-form-item :label="t('users.username')" prop="username">
        <el-input
          v-model="form.username"
          :placeholder="t('users.usernamePlaceholder')"
          :maxlength="USER_LIMITS.username"
          autocomplete="off"
        />
      </el-form-item>

      <el-form-item :label="t('users.password')" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          :placeholder="t('users.passwordPlaceholder')"
          :maxlength="USER_LIMITS.password"
          autocomplete="new-password"
        />
      </el-form-item>

      <el-form-item :label="t('users.confirm')" prop="confirm">
        <el-input
          v-model="form.confirm"
          type="password"
          show-password
          :placeholder="t('users.confirmPlaceholder')"
          :maxlength="USER_LIMITS.password"
          autocomplete="new-password"
        />
      </el-form-item>

      <p class="user__hint">{{ t('users.hint') }}</p>
    </el-form>

    <template #footer>
      <div class="user__footer">
        <el-button @click="visible = false">{{ t('users.actions.cancel') }}</el-button>
        <el-button type="primary" :loading="pending" @click="submit">
          {{ pending ? t('users.actions.creating') : t('users.actions.create') }}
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
import { createUser, USER_LIMITS, USERNAME_PATTERN, type ManagedUser } from '@/api/users'
import { showMessage } from '@/utils/feedback'

const emit = defineEmits<{ created: [user: ManagedUser] }>()
const visible = defineModel<boolean>({ required: true })

const { t } = useI18n()

const formRef = ref<FormInstance>()
const pending = ref(false)
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const form = reactive({
  username: '',
  password: '',
  confirm: '',
})

const rules = computed<FormRules>(() => ({
  username: [
    { required: true, message: t('users.error.username'), trigger: 'blur' },
    { pattern: USERNAME_PATTERN, message: t('users.error.username'), trigger: 'blur' },
  ],
  password: [
    {
      required: true,
      message: t('users.error.password', { min: USER_LIMITS.minPassword }),
      trigger: 'blur',
    },
    {
      min: USER_LIMITS.minPassword,
      max: USER_LIMITS.password,
      message: t('users.error.password', { min: USER_LIMITS.minPassword }),
      trigger: 'blur',
    },
  ],
  confirm: [
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
        if (value !== form.password) callback(new Error(t('users.error.confirm')))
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

// 每次打开都清空，避免上一次输的账号密码留在框里
watch(visible, (open) => {
  if (!open) return
  form.username = ''
  form.password = ''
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
    const data = await createUser({ username: form.username, password: form.password })
    showMessage(t('users.created', { username: data.user.username }), 'success')
    emit('created', data.user)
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
.user__alert {
  margin-bottom: 16px;
}

.user__hint {
  margin-top: 4px;
  padding: 8px 10px;
  border-radius: var(--bh-radius-sm);
  background-color: var(--bh-color-surface-muted);
  color: var(--bh-color-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.user__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
