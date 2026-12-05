import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  archiveProject,
  createProject,
  deleteProject,
  listProjects,
  restoreProject,
  updateProject,
  type Project,
  type ProjectDraft,
  type ProjectPatch,
} from '@/api/projects'

export const useProjectsStore = defineStore('projects', () => {
  const items = ref<Project[]>([])
  const loading = ref(false)
  // 已经拉过一次就不用每次进页面都打接口，切走再回来直接用缓存
  const loaded = ref(false)

  const active = computed(() => items.value.filter((item) => item.status === 'active'))
  const archived = computed(() => items.value.filter((item) => item.status === 'archived'))
  const total = computed(() => items.value.length)

  // 后端按创建时间倒序给，这里只做覆盖或前插，保持顺序一致
  function upsert(project: Project) {
    const index = items.value.findIndex((item) => item.id === project.id)
    if (index >= 0) items.value[index] = project
    else items.value.unshift(project)
  }

  async function load(force = false): Promise<void> {
    if (loading.value) return
    if (loaded.value && !force) return

    loading.value = true
    try {
      const data = await listProjects()
      items.value = data.projects
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function create(draft: ProjectDraft): Promise<Project> {
    const { project } = await createProject(draft)
    upsert(project)
    return project
  }

  async function update(id: string, patch: ProjectPatch): Promise<Project> {
    const { project } = await updateProject(id, patch)
    upsert(project)
    return project
  }

  async function archive(id: string): Promise<Project> {
    const { project } = await archiveProject(id)
    upsert(project)
    return project
  }

  async function restore(id: string): Promise<Project> {
    const { project } = await restoreProject(id)
    upsert(project)
    return project
  }

  async function remove(id: string): Promise<void> {
    await deleteProject(id)
    items.value = items.value.filter((item) => item.id !== id)
  }

  return {
    items,
    loading,
    loaded,
    active,
    archived,
    total,
    load,
    create,
    update,
    archive,
    restore,
    remove,
  }
})
