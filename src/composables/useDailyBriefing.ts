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

function truncate(text: string, max = 220): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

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

function parseHhMm(timeHhMm: string): { hour: number; minute: number } {
  const [hh, mm] = (timeHhMm || '08:00').split(':').map((x) => parseInt(x, 10))
  return {
    hour: Number.isFinite(hh) && hh >= 0 && hh < 24 ? hh : 8,
    minute: Number.isFinite(mm) && mm >= 0 && mm < 60 ? mm : 0,
  }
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

  const { hour, minute } = parseHhMm(briefing.time)
  const body = buildBody(overview, Array.isArray(items) ? items : [])

  try {
    // Prefer next exact fire so body can be refreshed on each app open/reschedule.
    const now = new Date()
    const trigger = new Date(now)
    trigger.setHours(hour, minute, 0, 0)
    if (trigger.getTime() <= now.getTime()) {
      trigger.setDate(trigger.getDate() + 1)
    }

    sendNotification({
      id: BRIEFING_NOTIFICATION_ID,
      title: "Today’s briefing",
      body,
      largeBody: body,
      schedule: Schedule.at(trigger, false, true),
      extra: { deepLink: EXTRA_BRIEFING },
      autoCancel: true,
    })
  } catch (e) {
    return e instanceof Error ? e.message : 'Failed to schedule notification'
  }

  return `Scheduled daily at ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} (next refresh on app open)`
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
