import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
  cancel,
  Schedule,
} from '@tauri-apps/plugin-notification'
import * as api from '@/api'
import { useSettingsStore } from '@/stores/settings'
import type { AggregatedCalendarItem, DailyOverview } from '@/types'

/** Stable notification id for the daily briefing (32-bit). */
export const BRIEFING_NOTIFICATION_ID = 42001

const EXTRA_BRIEFING = 'briefing=today'

function todayYmd(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
}

function nextTriggerDate(timeHhMm: string, timeZone: string): Date {
  const [hh, mm] = timeHhMm.split(':').map((x) => parseInt(x, 10))
  const hour = Number.isFinite(hh) ? hh : 8
  const minute = Number.isFinite(mm) ? mm : 0

  // Build "now" parts in user TZ, then construct the next local wall-clock fire in that TZ.
  const now = new Date()
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]))
  const y = parseInt(parts.year, 10)
  const mo = parseInt(parts.month, 10)
  const d = parseInt(parts.day, 10)
  const curH = parseInt(parts.hour, 10)
  const curM = parseInt(parts.minute, 10)

  // Approximate: treat user-local Y-M-D H:M as if in the device local zone for Schedule.at.
  // Accurate enough when device TZ matches settings timezone (recommended).
  let trigger = new Date(y, mo - 1, d, hour, minute, 0, 0)
  if (curH > hour || (curH === hour && curM >= minute)) {
    trigger = new Date(y, mo - 1, d + 1, hour, minute, 0, 0)
  }
  return trigger
}

function truncate(text: string, max = 220): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

function buildBody(overview: DailyOverview | null, items: AggregatedCalendarItem[]): string {
  if (overview?.status === 'ready' && overview.content?.trim()) {
    return truncate(overview.content)
  }
  if (items.length) {
    const lines = items.slice(0, 5).map((i) => {
      const when = i.all_day ? 'All day' : i.time || ''
      return `• ${when ? `${when} ` : ''}${i.title}`.trim()
    })
    return truncate(lines.join('\n'))
  }
  return 'Tap for today’s plan'
}

export async function cancelDailyBriefingNotification(): Promise<void> {
  try {
    await cancel([BRIEFING_NOTIFICATION_ID])
  } catch {
    // Plugin may be unavailable on some desktop targets
  }
}

export async function syncDailyBriefingNotification(): Promise<string> {
  const settings = useSettingsStore()
  if (!settings.loaded) {
    try {
      await settings.load()
    } catch (e) {
      return e instanceof Error ? e.message : 'Failed to load settings'
    }
  }

  const briefing = settings.dailyBriefing
  if (!briefing.enabled) {
    await cancelDailyBriefingNotification()
    return 'Daily briefing notification disabled'
  }

  let granted = false
  try {
    granted = await isPermissionGranted()
    if (!granted) {
      const permission = await requestPermission()
      granted = permission === 'granted'
    }
  } catch {
    return 'Notifications are not available on this platform'
  }

  if (!granted) {
    return 'Notification permission denied'
  }

  const tz = settings.effectiveTimezone
  const date = todayYmd(tz)
  let overview: DailyOverview | null = null
  let items: AggregatedCalendarItem[] = []
  try {
    ;[overview, items] = await Promise.all([
      api.getDailyOverview(date).catch(() => null),
      api.getCalendarAggregate(date, date).catch(() => []),
    ])
  } catch {
    // use fallbacks
  }

  await cancelDailyBriefingNotification()

  const trigger = nextTriggerDate(briefing.time || '08:00', tz)
  try {
    await sendNotification({
      id: BRIEFING_NOTIFICATION_ID,
      title: "Today’s briefing",
      body: buildBody(overview, Array.isArray(items) ? items : []),
      schedule: Schedule.at(trigger, false, true),
      extra: { deepLink: EXTRA_BRIEFING },
    })
  } catch (e) {
    return e instanceof Error ? e.message : 'Failed to schedule notification'
  }

  return `Scheduled for ${trigger.toLocaleString()}`
}

export function briefingDeepLinkFromNotificationExtra(extra: unknown): boolean {
  if (!extra || typeof extra !== 'object') return false
  const record = extra as Record<string, unknown>
  const deep = record.deepLink ?? record.deep_link
  return deep === EXTRA_BRIEFING || deep === 'today'
}
