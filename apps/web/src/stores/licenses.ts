import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { listLicenses, revokeLicense, type License } from '@/api/licenses'

export const useLicensesStore = defineStore('licenses', () => {
  const items = ref<License[]>([])
  const loading = ref(false)
  // 已经拉过一次就不再重复请求，刷新走 force
  const loaded = ref(false)

  const total = computed(() => items.value.length)
  const active = computed(() => items.value.filter((item) => item.status === 'active'))
  const revoked = computed(() => items.value.filter((item) => item.status === 'revoked'))

  // 后端按签发时间倒序给，这里保持同样的顺序，新签的插到最前面
  function upsert(license: License) {
    const index = items.value.findIndex((item) => item.id === license.id)
    if (index >= 0) items.value[index] = license
    else items.value.unshift(license)
  }

  async function load(force = false): Promise<void> {
    if (loading.value) return
    if (loaded.value && !force) return

    loading.value = true
    try {
      const data = await listLicenses()
      items.value = data.licenses
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function revoke(id: string, reason?: string): Promise<License> {
    const { license } = await revokeLicense(id, reason)
    upsert(license)
    return license
  }

  return {
    items,
    loading,
    loaded,
    total,
    active,
    revoked,
    load,
    revoke,
  }
})
