<template>
  <div class="login">
    <section class="panel">
      <header class="brand">
        <img class="mark" src="/favicon.svg" alt="logo" />
        <div class="wording">
          <h1>{{ t('common.appName') }}</h1>
          <p>{{ t('auth.subtitle') }}</p>
        </div>
      </header>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.prevent="submit"
      >
        <el-form-item :label="t('auth.username')" prop="username">
          <el-input
            v-model="form.username"
            :placeholder="t('auth.usernamePlaceholder')"
            autocomplete="username"
          />
        </el-form-item>

        <el-form-item :label="t('auth.password')" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            :placeholder="t('auth.passwordPlaceholder')"
            autocomplete="current-password"
            @keyup.enter="submit"
          />
        </el-form-item>

        <el-alert
          v-if="errorText"
          :title="errorText"
          type="error"
          :closable="false"
          show-icon
          class="alert"
        />

        <el-button type="primary" native-type="submit" :loading="pending" class="submit">
          {{ pending ? t('auth.submitting') : t('auth.submit') }}
        </el-button>
      </el-form>

      <p class="footer">{{ t('auth.footer') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { FormInstance, FormRules } from 'element-plus'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const formRef = ref<FormInstance>()
const pending = ref(false)
const errorCode = ref<number | null>(null)
const errorDetail = ref<Record<string, unknown>>({})

const form = reactive({ username: '', password: '' })

const rules = computed<FormRules>(() => ({
  username: [{ required: true, message: t('auth.usernameRequired'), trigger: 'blur' }],
  password: [{ required: true, message: t('auth.passwordRequired'), trigger: 'blur' }],
}))

// 文案全部来自语言包，后端只提供码与参数
const errorText = computed(() => {
  if (errorCode.value === null) return ''
  return t(errorMessageKey(errorCode.value), errorDetail.value)
})

function resolveRedirect(): string {
  const target = route.query.redirect
  // 只接受站内路径，挡住外面塞进来的绝对地址
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')
    ? target
    : '/'
}

async function submit() {
  if (pending.value) return

  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  pending.value = true
  errorCode.value = null
  errorDetail.value = {}
  try {
    await auth.login(form.username, form.password)
    await router.replace(resolveRedirect())
  } catch (error) {
    errorCode.value = error instanceof ApiError ? error.code : NETWORK_ERROR
    errorDetail.value = error instanceof ApiError ? error.detail : {}
    form.password = ''
  } finally {
    pending.value = false
  }
}
</script>

<style scoped lang="less">
.login {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(circle at 18% 12%, var(--bh-color-primary-soft), transparent 46%),
    var(--bh-color-bg);

  .panel {
    width: 100%;
    max-width: 400px;
    padding: 36px 32px 28px;
    background: var(--bh-color-surface);
    border: 1px solid var(--bh-color-border);
    border-radius: var(--bh-radius-lg);
    box-shadow: var(--bh-shadow-md);

    .brand {
      display: flex;
      gap: 14px;
      align-items: center;
      margin-bottom: 26px;

      .mark {
        display: flex;
        width: 42px;
        height: 42px;
        align-items: center;
        justify-content: center;
      }

      .wording {
        h1 {
          margin: 0;
          font-size: var(--bh-font-size-xl);
          font-weight: 600;
          line-height: 1.2;
          color: var(--bh-color-primary-strong);
        }

        p {
          margin: 4px 0 0;
          font-size: var(--bh-font-size-sm);
          color: var(--bh-color-text-secondary);
        }
      }
    }

    .alert {
      margin-bottom: 16px;
    }

    .submit {
      width: 100%;
    }

    .footer {
      margin: 22px 0 0;
      font-size: 13px;
      line-height: 1.6;
      color: var(--bh-color-text-muted);
    }
  }
}

@media (width <= 640px) {
  .login {
    padding: 16px;

    .panel {
      padding: 28px 20px 22px;
    }
  }
}
</style>
