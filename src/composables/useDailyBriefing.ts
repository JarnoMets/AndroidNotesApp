import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
  cancel,
  Schedule,
  onAction,
} from '@tauri-apps/plugin-notification'
import type { PluginListener } from '@tauri-apps/api/core'
import * as api from '@/api'
import { useSettingsStore } from '@/stores/settings'
import type { AggregatedCalendarItem, DailyOverview } from '@/types'

/** Stable notification id for the daily briefing (32-bit). */
export const BRIEFING_NOTIFICATION_ID = 42001

const EXTRA_BRIEFING = 'briefing=today'

/** Strip markdown / noise so notification text stays readable (no ** or #). */
export function plainTextFromMarkdown(text: string, max = 280): string {
  let t = text
    .replace(/\r\n/g, '\n')
    // fenced code
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    // headings / bold / italic / links / images
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '• ')
    .replace(/^\d+\.\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim()

  // Collapse to a few short lines for the shade
  const lines = t
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6)
  t = lines.join('\n')

  if (t.length <= max) return t
  return `${t.slice(0, max - 1).trimEnd()}…`
}

function todayYmd(timeZone: string, at: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(at)
  } catch {
    const d = at
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
}

function parseHhMm(timeHhMm: string): { hour: number; minute: number } {
  const [hh, mm] = (timeHhMm || '08:00').split(':').map((x) => parseInt(x, 10))
  return {
    hour: Number.isFinite(hh) && hh >= 0 && hh < 24 ? hh : 8,
    minute: Number.isFinite(mm) && mm >= 0 && mm < 60 ? mm : 0,
  }
}

/** Next local wall-clock fire for HH:MM (device local; keep device TZ ≈ settings TZ). */
function nextTrigger(hour: number, minute: number, from: Date = new Date()): Date {
  const trigger = new Date(from)
  trigger.setSeconds(0, 0)
  trigger.setHours(hour, minute, 0, 0)
  if (trigger.getTime() <= from.getTime()) {
    trigger.setDate(trigger.getDate() + 1)
  }
  return trigger
}

function buildBody(
  fireDate: string,
  overview: DailyOverview | null,
  items: AggregatedCalendarItem[],
): string {
  // Only use AI overview when it matches the day the notification will fire.
  if (
    overview?.status === 'ready' &&
    overview.content?.trim() &&
    overview.date === fireDate
  ) {
    return plainTextFromMarkdown(overview.content)
  }

  const dayItems = (Array.isArray(items) ? items : []).filter((i) => i.date === fireDate)
  if (dayItems.length) {
    const lines = dayItems.slice(0, 5).map((i) => {
      const when = i.all_day ? 'All day' : i.time || ''
      return `• ${when ? `${when} ` : ''}${i.title}`.trim()
    })
    return plainTextFromMarkdown(lines.join('\n'))
  }

  return 'Tap to open today’s briefing'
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
  const { hour, minute } = parseHhMm(briefing.time)
  const trigger = nextTrigger(hour, minute)
  const fireDate = todayYmd(tz, trigger)

  let overview: DailyOverview | null = null
  let items: AggregatedCalendarItem[] = []
  try {
    ;[overview, items] = await Promise.all([
      api.getDailyOverview(fireDate).catch(() => null),
      api.getCalendarAggregate(fireDate, fireDate).catch(() => []),
    ])
  } catch {
    // use fallbacks
  }

  await cancelDailyBriefingNotification()

  const body = buildBody(fireDate, overview, Array.isArray(items) ? items : [])
  const titleDate = fireDate.slice(5).replace('-', '/') // MM/DD-ish
  const title = `Briefing ${titleDate}`

  try {
    sendNotification({
      id: BRIEFING_NOTIFICATION_ID,
      title,
      body,
      largeBody: body,
      schedule: Schedule.at(trigger, false, true),
      extra: { deepLink: EXTRA_BRIEFING, date: fireDate },
      autoCancel: true,
    })
  } catch (e) {
    return e instanceof Error ? e.message : 'Failed to schedule notification'
  }

  return `Scheduled for ${fireDate} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function briefingDeepLinkFromNotificationExtra(extra: unknown): boolean {
  if (!extra || typeof extra !== 'object') return false
  const record = extra as Record<string, unknown>
  const deep = record.deepLink ?? record.deep_link
  return deep === EXTRA_BRIEFING || deep === 'today'
}

/** Listen for notification taps that should open the daily briefing chat. */
export async function listenForBriefingNotification(
  onBriefing: () => void,
): Promise<PluginListener | null> {
  try {
    return await onAction((notification) => {
      if (
        notification.id === BRIEFING_NOTIFICATION_ID ||
        briefingDeepLinkFromNotificationExtra(notification.extra)
      ) {
        onBriefing()
      }
    })
  } catch {
    return null
  }
}
