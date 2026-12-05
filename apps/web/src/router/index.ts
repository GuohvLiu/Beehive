import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/LoginView.vue'),
    meta: { titleKey: 'auth.title', guestOnly: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/AppLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'overview',
        component: () => import('@/pages/WorkspaceView.vue'),
        meta: { titleKey: 'menu.overview' },
      },
      {
        path: 'projects',
        name: 'projects',
        component: () => import('@/pages/ProjectsView.vue'),
        meta: { titleKey: 'menu.projects' },
      },
      {
        path: 'licenses/issue',
        name: 'license-issue',
        component: () => import('@/pages/LicensesIssueView.vue'),
        meta: { titleKey: 'menu.licenseIssue' },
      },
      {
        path: 'licenses',
        name: 'licenses',
        component: () => import('@/pages/LicensesView.vue'),
        meta: { titleKey: 'menu.licenses' },
      },
      {
        path: 'time',
        name: 'time-check',
        component: () => import('@/pages/TimeCheckView.vue'),
        meta: { titleKey: 'menu.timeCheck' },
      },
      {
        path: 'accounts',
        name: 'accounts',
        component: () => import('@/pages/AccountsView.vue'),
        meta: { titleKey: 'menu.accounts', adminOnly: true },
      },
      {
        path: 'audit',
        name: 'audit',
        component: () => import('@/pages/AuditLogView.vue'),
        meta: { titleKey: 'menu.audit', adminOnly: true },
      },
      {
        path: 'ops',
        name: 'ops',
        component: () => import('@/pages/OpsView.vue'),
        meta: { titleKey: 'menu.ops', adminOnly: true },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/NotFoundView.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  // 会话真相只在服务端，进站先问一次；之后状态缓存住，不再重复问
  if (auth.status === 'idle') await auth.restore()

  if (to.matched.some((record) => record.meta.requiresAuth) && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'overview' }
  }

  // 菜单里藏了，地址栏直接敲也要拦住
  if (to.meta.adminOnly && auth.user?.role !== 'admin') {
    return { name: 'overview' }
  }
})

export default router
