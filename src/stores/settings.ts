import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '@/api'
import type {
  WorkingHours,
  DailyBriefing,
  UserSettingsResponse,
} from '@/types'
import {
  DEFAULT_WORKING_HOURS,
  DEFAULT_DAILY_BRIEFING,
  DEFAULT_TIMEZONE,
} from '@/types'

export const useSettingsStore = defineStore('userSettings', () => {
  const loaded = ref(false)
  const loading = ref(false)
  const theme = ref('dark')
  const weekStartsOnMonday = ref(true)
  const workingHours = ref<WorkingHours>({ ...DEFAULT_WORKING_HOURS })
  const timezone = ref(DEFAULT_TIMEZONE)
  const dailyBriefing = ref<DailyBriefing>({ ...DEFAULT_DAILY_BRIEFING })

  const effectiveTimezone = computed(
    () => timezone.value || Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE,
  )

  function apply(data: UserSettingsResponse) {
    theme.value = data.theme || 'dark'
    weekStartsOnMonday.value = data.week_starts_on_monday ?? true
    workingHours.value = {
      ...DEFAULT_WORKING_HOURS,
      ...(data.working_hours ?? {}),
      days: [...(data.working_hours?.days ?? DEFAULT_WORKING_HOURS.days)],
    }
    timezone.value = data.timezone || DEFAULT_TIMEZONE
    dailyBriefing.value = {
      ...DEFAULT_DAILY_BRIEFING,
      ...(data.daily_briefing ?? {}),
    }
    loaded.value = true
  }

  async function load() {
    if (loading.value) return
    loading.value = true
    try {
      const data = await api.getSettings()
      apply(data)
    } finally {
      loading.value = false
    }
  }

  async function savePatch(patch: Parameters<typeof api.updateSettings>[0]) {
    const data = await api.updateSettings(patch)
    apply(data)
    return data
  }

  async function setTimezone(value: string) {
    return savePatch({ timezone: value.trim() || DEFAULT_TIMEZONE })
  }

  async function setWorkingHours(value: WorkingHours) {
    return savePatch({
      working_hours: {
        enabled: value.enabled,
        start: value.start,
        end: value.end,
        days: [...value.days],
      },
    })
  }

  async function setDailyBriefing(value: DailyBriefing) {
    return savePatch({
      daily_briefing: {
        enabled: value.enabled,
        time: value.time || DEFAULT_DAILY_BRIEFING.time,
      },
    })
  }

  async function setWeekStartsOnMonday(value: boolean) {
    return savePatch({ week_starts_on_monday: value })
  }

  function reset() {
    loaded.value = false
    theme.value = 'dark'
    weekStartsOnMonday.value = true
    workingHours.value = { ...DEFAULT_WORKING_HOURS }
    timezone.value = DEFAULT_TIMEZONE
    dailyBriefing.value = { ...DEFAULT_DAILY_BRIEFING }
  }

  return {
    loaded,
    loading,
    theme,
    weekStartsOnMonday,
    workingHours,
    timezone,
    dailyBriefing,
    effectiveTimezone,
    load,
    savePatch,
    setTimezone,
    setWorkingHours,
    setDailyBriefing,
    setWeekStartsOnMonday,
    reset,
  }
})
