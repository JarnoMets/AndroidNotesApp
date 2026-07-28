import { ref, onMounted, onUnmounted } from 'vue'

/** True tablet / large short-edge layout — not phone landscape. */
const TABLET_QUERY = '(min-width: 900px) and (min-height: 600px)'
/** Wide but short — phone rotated to landscape. */
const PHONE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 520px)'

export function useMediaQuery(query: string) {
  const matches = ref(false)
  let mql: MediaQueryList | null = null

  function onChange(event: MediaQueryListEvent | MediaQueryList) {
    matches.value = event.matches
  }

  onMounted(() => {
    mql = window.matchMedia(query)
    matches.value = mql.matches
    mql.addEventListener('change', onChange)
  })

  onUnmounted(() => {
    mql?.removeEventListener('change', onChange)
  })

  return matches
}

export function useIsTablet() {
  return useMediaQuery(TABLET_QUERY)
}

export function useIsPhoneLandscape() {
  return useMediaQuery(PHONE_LANDSCAPE_QUERY)
}

export function useIsLandscape() {
  return useMediaQuery('(orientation: landscape)')
}
