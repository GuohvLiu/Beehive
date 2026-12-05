<template>
  <div class="issue">
    <header class="issue__head">
      <h1 class="issue__title">{{ t('licenses.issue.title') }}</h1>
      <p class="issue__desc">{{ t('licenses.issue.description') }}</p>
    </header>

    <el-alert
      v-if="noProject"
      type="info"
      :closable="false"
      show-icon
      class="issue__alert"
      :title="t('licenses.issue.projectEmpty')"
    >
      <el-button link type="primary" @click="goProjects">{{ t('menu.projects') }}</el-button>
    </el-alert>

    <section v-if="issued" class="issue__panel">
      <div class="result__head">
        <el-icon class="result__icon"><Tickets /></el-icon>
        <div>
          <h2 class="result__title">{{ t('licenses.issue.resultTitle') }}</h2>
          <p class="result__hint">{{ t('licenses.issue.resultHint') }}</p>
        </div>
      </div>

      <el-descriptions :column="2" border class="result__table">
        <el-descriptions-item :label="t('licenses.issue.summary.id')">
          <code class="result__mono">{{ issued.id }}</code>
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.project')">
          {{ issued.projectName }} · {{ issued.projectSlug }}
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.customer')">
          {{ customerText }}
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.machine')">
          {{ issued.machineId || t('licenses.issue.unlimited') }}
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.features')">
          <template v-if="issued.features.length > 0">
            <el-tag
              v-for="item in issued.features"
              :key="item"
              class="result__tag"
              size="small"
              type="info"
              effect="plain"
            >
              {{ item }}
            </el-tag>
          </template>
          <span v-else class="result__muted">{{ t('licenses.issue.unlimited') }}</span>
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.limits')">
          {{ limitsText }}
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.expires')">
          {{
            issued.expiresAt ? formatDate(issued.expiresAt, locale) : t('licenses.issue.permanent')
          }}
        </el-descriptions-item>

        <el-descriptions-item :label="t('licenses.issue.summary.keyId')">
          <code class="result__mono">{{ issued.keyId }}</code>
        </el-descriptions-item>
      </el-descriptions>

      <div class="result__actions">
        <el-button type="primary" tag="a" :href="downloadUrl" :download="downloadName">
          {{ t('licenses.issue.download') }}
        </el-button>
        <el-button @click="reset">{{ t('licenses.issue.reset') }}</el-button>
      </div>
    </section>

    <section v-else class="issue__panel">
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="issue__form"
        @submit.prevent="submit"
      >
        <div class="issue__grid">
          <el-form-item class="issue__span" :label="t('licenses.issue.project')" prop="projectId">
            <el-select
              v-model="form.projectId"
              class="issue__control"
              :placeholder="t('licenses.issue.projectPlaceholder')"
            >
              <el-option
                v-for="project in store.active"
                :key="project.id"
                :label="`${project.name} · ${project.slug}`"
                :value="project.id"
              />
            </el-select>
          </el-form-item>

          <el-form-item :label="t('licenses.issue.machine')" prop="machineId">
            <el-input
              v-model="form.machineId"
              :placeholder="t('licenses.issue.machinePlaceholder')"
              clearable
            />
            <p class="issue__hint">
              {{ t('licenses.issue.machineHint', { max: LICENSE_LIMITS.machineId }) }}
            </p>
          </el-form-item>

          <el-form-item
            :label="t('licenses.issue.features')"
            prop="features"
            :class="{ 'issue__field--off': featureOptions.length === 0 }"
          >
            <el-select
              v-model="form.features"
              class="issue__control"
              multiple
              :disabled="featureOptions.length === 0"
              :placeholder="
                featureOptions.length === 0
                  ? t('licenses.issue.featuresEmpty')
                  : t('licenses.issue.featuresPlaceholder')
              "
            >
              <el-option v-for="item in featureOptions" :key="item" :label="item" :value="item" />
            </el-select>
          </el-form-item>

          <el-form-item :label="t('licenses.issue.customerName')" prop="customer.name">
            <el-input v-model="form.customer.name" clearable />
          </el-form-item>

          <el-form-item :label="t('licenses.issue.customerContact')" prop="customer.contact">
            <el-input v-model="form.customer.contact" clearable />
          </el-form-item>

          <el-form-item
            class="issue__span"
            :label="t('licenses.issue.customerNote')"
            prop="customer.note"
          >
            <el-input v-model="form.customer.note" type="textarea" :rows="2" />
          </el-form-item>

          <el-form-item :label="t('licenses.issue.maxUsers')" prop="maxUsers">
            <el-input-number
              v-model="form.maxUsers"
              class="issue__control"
              :min="1"
              :max="LICENSE_LIMITS.quantity"
              controls-position="right"
              :placeholder="t('licenses.issue.unlimited')"
            />
          </el-form-item>

          <el-form-item :label="t('licenses.issue.maxDevices')" prop="maxDevices">
            <el-input-number
              v-model="form.maxDevices"
              class="issue__control"
              :min="1"
              :max="LICENSE_LIMITS.quantity"
              controls-position="right"
              :placeholder="t('licenses.issue.unlimited')"
            />
          </el-form-item>

          <el-form-item :label="t('licenses.issue.expiresAt')" prop="expiresAt">
            <el-date-picker
              v-model="form.expiresAt"
              class="issue__control"
              type="date"
              value-format="YYYY-MM-DD"
              :placeholder="t('licenses.issue.expiresPlaceholder')"
            />
          </el-form-item>
        </div>

        <div class="issue__actions">
          <el-button type="primary" native-type="submit" :loading="submitting">
            {{ submitting ? t('licenses.issue.submitting') : t('licenses.issue.submit') }}
          </el-button>
        </div>
      </el-form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { FormInstance, FormRules } from 'element-plus'
import { ApiError, NETWORK_ERROR } from '@/api/client'
import { errorMessageKey } from '@/api/errorMessages'
import {
  issueLicense,
  licenseContentUrl,
  licenseFileName,
  LICENSE_LIMITS,
  type License,
} from '@/api/licenses'
import { Tickets } from '@/components/icons'
import { useProjectsStore } from '@/stores/projects'
import { formatDate } from '@/utils/format'
import { showMessage } from '@/utils/feedback'

const { t, locale } = useI18n()
const router = useRouter()
const store = useProjectsStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const issued = ref<License | null>(null)

const form = reactive({
  projectId: '',
  machineId: '',
  customer: { name: '', contact: '', note: '' },
  features: [] as string[],
  maxUsers: undefined as number | undefined,
  maxDevices: undefined as number | undefined,
  expiresAt: '',
})

const rules = computed<FormRules>(() => ({
  projectId: [{ required: true, message: t('licenses.issue.projectRequired'), trigger: 'change' }],
  machineId: [
    {
      max: LICENSE_LIMITS.machineId,
      message: t('licenses.error.machine', { max: LICENSE_LIMITS.machineId }),
      trigger: 'blur',
    },
  ],
  'customer.name': [
    {
      max: LICENSE_LIMITS.customerName,
      message: t('licenses.error.customer', {
        max: LICENSE_LIMITS.customerName,
        maxNote: LICENSE_LIMITS.customerNote,
      }),
      trigger: 'blur',
    },
  ],
  'customer.contact': [
    {
      max: LICENSE_LIMITS.customerContact,
      message: t('licenses.error.customer', {
        max: LICENSE_LIMITS.customerName,
        maxNote: LICENSE_LIMITS.customerNote,
      }),
      trigger: 'blur',
    },
  ],
  'customer.note': [
    {
      max: LICENSE_LIMITS.customerNote,
      message: t('licenses.error.customer', {
        max: LICENSE_LIMITS.customerName,
        maxNote: LICENSE_LIMITS.customerNote,
      }),
      trigger: 'blur',
    },
  ],
}))

const selectedProject = computed(
  () => store.active.find((item) => item.id === form.projectId) ?? null,
)
const featureOptions = computed(() => selectedProject.value?.features ?? [])
const noProject = computed(() => store.loaded && store.active.length === 0)

// 换项目就把功能项清掉，否则会带上上一个项目的选项
watch(
  () => form.projectId,
  () => {
    form.features = []
  },
)

const customerText = computed(() => {
  if (!issued.value) return ''
  const { name, contact } = issued.value.customer
  const parts = [name, contact].filter((item): item is string => Boolean(item))
  return parts.length > 0 ? parts.join(' · ') : t('licenses.issue.unlimited')
})

const limitsText = computed(() => {
  if (!issued.value) return ''
  const users = issued.value.maxUsers ?? t('licenses.issue.unlimited')
  const devices = issued.value.maxDevices ?? t('licenses.issue.unlimited')
  return `${t('licenses.issue.maxUsers')} ${users} / ${t('licenses.issue.maxDevices')} ${devices}`
})

const downloadUrl = computed(() => (issued.value ? licenseContentUrl(issued.value.id) : ''))
const downloadName = computed(() => (issued.value ? licenseFileName(issued.value) : ''))

function notifyError(error: unknown) {
  const code = error instanceof ApiError ? error.code : NETWORK_ERROR
  const detail = error instanceof ApiError ? error.detail : {}
  showMessage(t(errorMessageKey(code), detail), 'error')
}

function goProjects() {
  void router.push({ name: 'projects' })
}

function reset() {
  issued.value = null
  formRef.value?.resetFields()
  form.features = []
  form.maxUsers = undefined
  form.maxDevices = undefined
}

async function submit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const { license } = await issueLicense({
      projectId: form.projectId,
      machineId: form.machineId.trim(),
      customer: {
        name: form.customer.name.trim(),
        contact: form.customer.contact.trim(),
        note: form.customer.note.trim(),
      },
      features: form.features,
      maxUsers: form.maxUsers ?? null,
      maxDevices: form.maxDevices ?? null,
      // 到期按当天 23:59:59 算，避免客户当天下午就被判定过期
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).getTime() : null,
    })

    issued.value = license
    showMessage(t('licenses.issue.toast.issued'), 'success')
  } catch (error) {
    notifyError(error)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  store.load().catch(notifyError)
})
</script>

<style scoped lang="less">
.issue {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}

.issue__title {
  font-size: var(--bh-font-size-2xl);
  line-height: 1.3;
}

.issue__desc {
  margin-top: 6px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.issue__panel {
  padding: 20px;
  border: 1px solid var(--bh-color-border);
  border-radius: var(--bh-radius-md);
  background-color: var(--bh-color-surface);
}

.issue__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 20px;
}

.issue__span {
  grid-column: 1 / -1;
}

.issue__control {
  width: 100%;
}

.issue__hint {
  margin-top: 4px;
  color: var(--bh-color-text-muted);
  font-size: 12px;
}

.issue__actions {
  margin-top: 4px;
}

.result__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.result__icon {
  margin-top: 2px;
  color: var(--bh-color-primary-strong);
  font-size: 22px;
}

.result__title {
  font-size: var(--bh-font-size-lg);
}

.result__hint {
  margin-top: 4px;
  color: var(--bh-color-text-secondary);
  font-size: var(--bh-font-size-sm);
}

.result__table {
  margin-bottom: 16px;
}

.result__mono {
  font-family: var(--bh-font-mono);
  font-size: 12px;
}

.result__tag {
  margin-right: 6px;
}

.result__muted {
  color: var(--bh-color-text-muted);
}

.result__actions {
  display: flex;
  gap: 12px;
}

@media (width <= 640px) {
  .issue__grid {
    grid-template-columns: 1fr;
  }
}
</style>
