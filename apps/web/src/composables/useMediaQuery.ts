import { onScopeDispose, ref } from 'vue'

/** 监听一条媒体查询，组件卸载时自动解绑 */
export function useMediaQuery(query: string) {
  const matches = ref(false)

  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return matches
  }

  const mql = window.matchMedia(query)
  matches.value = mql.matches

  const onChange = (event: MediaQueryListEvent): void => {
    matches.value = event.matches
  }

  mql.addEventListener('change', onChange)
  onScopeDispose(() => mql.removeEventListener('change', onChange))

  return matches
}
