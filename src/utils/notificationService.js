import { getTodayKey } from '../db/database'
import { isNative } from './platformBridge'

const REMINDER_STORAGE_KEY = 'dolabim_reminder_v1'
const LAST_SENT_KEY = 'dolabim_reminder_last_sent'
const DAILY_NOTIF_ID = 1001

export function isNotificationSupported() {
  if (isNative()) return true
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getReminderConfig() {
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return { enabled: false, time: '08:30' }
}

export function saveReminderConfig(config) {
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(config))
  } catch { /* ignore */ }
}

export async function requestNotificationPermission() {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const perm = await LocalNotifications.requestPermissions()
    return perm.display === 'granted' ? 'granted' : 'denied'
  }
  if (!isNotificationSupported()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  return Notification.requestPermission()
}

export async function syncNativeNotificationSchedule(config) {
  if (!isNative()) return
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await LocalNotifications.cancel({ notifications: [{ id: DAILY_NOTIF_ID }] }).catch(() => {})

  if (!config?.enabled) return

  const [hourStr, minStr] = (config.time || '08:30').split(':')
  const hour = Number.isFinite(Number(hourStr)) ? Number(hourStr) : 8
  const minute = Number.isFinite(Number(minStr)) ? Number(minStr) : 30

  await LocalNotifications.schedule({
    notifications: [
      {
        id: DAILY_NOTIF_ID,
        title: 'Dolabım · Bugünün Kombini Hazır',
        body: 'Günün hava durumuna ve tarzına göre kombin önerin seni bekliyor.',
        schedule: {
          on: { hour, minute },
          allowWhileIdle: true,
        },
      },
    ],
  })
}

export async function sendLocalNotification({ title, body }) {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const perm = await LocalNotifications.checkPermissions()
    if (perm.display !== 'granted') {
      throw new Error('Bildirim izni verilmedi.')
    }
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Date.now() % 100000) + 2000,
          title,
          body,
          schedule: { at: new Date(Date.now() + 1000) },
        },
      ],
    })
    return true
  }

  if (!isNotificationSupported()) {
    throw new Error('Bu tarayıcı bildirimleri desteklemiyor.')
  }
  if (Notification.permission !== 'granted') {
    throw new Error('Bildirim izni verilmedi.')
  }

  const options = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: 'dolabim-daily-outfit',
    renotify: true,
  }

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready
      if (reg?.showNotification) {
        await reg.showNotification(title, options)
        return true
      }
    } catch { /* fallback to Notification API */ }
  }

  new Notification(title, options)
  return true
}

/**
 * Web/PWA ortamında sabah hatırlatma saati geldiyse günde bir kez yerel bildirim gösterir.
 * Native iOS/Android ortamında zamanlama işletim sistemi tarafından yapılır.
 */
export async function checkAndTriggerScheduledReminder(weather = null) {
  if (isNative()) return false
  const cfg = getReminderConfig()
  if (!cfg.enabled || !isNotificationSupported() || Notification.permission !== 'granted') {
    return false
  }

  const today = getTodayKey()
  if (localStorage.getItem(LAST_SENT_KEY) === today) {
    return false
  }

  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const [h, m] = (cfg.time || '08:30').split(':').map(Number)
  const targetMinutes = (h || 8) * 60 + (m || 30)

  if (nowMinutes < targetMinutes) return false

  const weatherText = weather
    ? `${weather.city} ${weather.temp}°C (${weather.description}) — `
    : ''

  await sendLocalNotification({
    title: 'Dolabım · Bugünün Kombini Hazır',
    body: `${weatherText}Günün tarz ve hava durumuna göre en iyi kombin önerin seni bekliyor.`,
  })

  localStorage.setItem(LAST_SENT_KEY, today)
  return true
}
