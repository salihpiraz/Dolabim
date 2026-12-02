import React, { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, resetPreferences } from '../db/database'
import { COLORS, STYLES } from '../utils/outfitEngine'
import { exportWardrobeZip, importWardrobeZip } from '../utils/backupService'
import {
  getReminderConfig,
  isNotificationSupported,
  requestNotificationPermission,
  saveReminderConfig,
  sendLocalNotification,
  syncNativeNotificationSchedule,
} from '../utils/notificationService'
import Modal from './Modal'
import {
  Bell,
  Brain,
  Download,
  Upload,
  RotateCcw,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react'

export default function SettingsModal({ onClose, weather }) {
  const [reminder, setReminder] = useState(() => getReminderConfig())
  const [notifStatus, setNotifStatus] = useState('')
  const [backupBusy, setBackupBusy] = useState(false)
  const [restoreMode, setRestoreMode] = useState('replace')
  const [backupMsg, setBackupMsg] = useState(null) // { type: 'ok'|'err', text }
  const fileRef = useRef(null)

  const prefRows = useLiveQuery(() => db.preferences.toArray(), [])

  const topStyles = (prefRows || [])
    .filter(r => r.key.startsWith('style:') && r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(r => ({
      label: STYLES.find(s => s.id === r.key.slice(6))?.label || r.key.slice(6),
      score: r.score,
    }))

  const topColors = (prefRows || [])
    .filter(r => r.key.startsWith('color:') && r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(r => ({
      ...(COLORS.find(c => c.id === r.key.slice(6)) || { label: r.key.slice(6), hex: '#71717A' }),
      score: r.score,
    }))

  async function toggleReminder() {
    if (!reminder.enabled) {
      const perm = await requestNotificationPermission()
      if (perm !== 'granted') {
        setNotifStatus(
          perm === 'unsupported'
            ? 'Bu tarayıcı bildirim desteklemiyor.'
            : 'Bildirim izni verilmedi.'
        )
        return
      }
      const next = { ...reminder, enabled: true }
      setReminder(next)
      saveReminderConfig(next)
      await syncNativeNotificationSchedule(next).catch(() => {})
      setNotifStatus('Sabah hatırlatıcı açıldı.')
    } else {
      const next = { ...reminder, enabled: false }
      setReminder(next)
      saveReminderConfig(next)
      await syncNativeNotificationSchedule(next).catch(() => {})
      setNotifStatus('Hatırlatıcı kapatıldı.')
    }
  }

  function handleTimeChange(time) {
    const next = { ...reminder, time }
    setReminder(next)
    saveReminderConfig(next)
    syncNativeNotificationSchedule(next).catch(() => {})
  }

  async function handleTestNotification() {
    setNotifStatus('')
    try {
      const perm = await requestNotificationPermission()
      if (perm !== 'granted') {
        setNotifStatus('Önce bildirim izni vermelisin.')
        return
      }
      const weatherText = weather
        ? `${weather.city} ${weather.temp}°C (${weather.description}) — `
        : ''
      await sendLocalNotification({
        title: 'Dolabım · Test Bildirimi',
        body: `${weatherText}Sabah kombin bildirimlerin aktif!`,
      })
      setNotifStatus('Test bildirimi gönderildi.')
    } catch (err) {
      setNotifStatus(err.message)
    }
  }

  async function handleExport() {
    setBackupBusy(true)
    setBackupMsg(null)
    try {
      const res = await exportWardrobeZip()
      setBackupMsg({
        type: 'ok',
        text: `${res.clothesCount} parça, ${res.outfitsCount} kombin yedeklendi (${res.fileName}).`,
      })
    } catch (err) {
      setBackupMsg({ type: 'err', text: 'Yedekleme hatası: ' + err.message })
    } finally {
      setBackupBusy(false)
    }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBackupBusy(true)
    setBackupMsg(null)
    try {
      const res = await importWardrobeZip(file, { mode: restoreMode })
      setBackupMsg({
        type: 'ok',
        text: `${res.clothesCount} parça, ${res.outfitsCount} kombin ve ${res.logsCount} günlük kaydı geri yüklendi.`,
      })
    } catch (err) {
      setBackupMsg({ type: 'err', text: err.message })
    } finally {
      setBackupBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} title="Ayarlar &amp; Veri">
      <div className="p-4 space-y-5">
        {/* 1. PWA Bildirimleri */}
        <section
          className="rounded-2xl p-4 space-y-3"
          style={{ background: '#09090B', border: '1px solid #27272A' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell size={16} style={{ color: '#E4D5B7' }} />
              <div>
                <h3 className="text-sm font-semibold text-white">Sabah Kombin Bildirimi</h3>
                <p className="text-xs text-zinc-500">Sunucusuz yerel PWA hatırlatıcısı</p>
              </div>
            </div>
            <button
              onClick={toggleReminder}
              disabled={!isNotificationSupported()}
              className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all"
              style={{
                background: reminder.enabled ? '#E4D5B7' : '#27272A',
                color: reminder.enabled ? '#09090B' : '#A1A1AA',
              }}
            >
              {reminder.enabled ? 'Açık' : 'Kapalı'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="text-xs text-zinc-400">Bildirim Saati</label>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={reminder.time}
                onChange={e => handleTimeChange(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs text-white outline-none"
                style={{ background: '#18181B', border: '1px solid #27272A' }}
              />
              <button
                onClick={handleTestNotification}
                className="px-3 py-1.5 rounded-lg text-xs font-medium"
                style={{ background: '#18181B', color: '#E4D5B7', border: '1px solid #27272A' }}
              >
                Test Et
              </button>
            </div>
          </div>

          {notifStatus && (
            <p className="text-xs text-zinc-400">{notifStatus}</p>
          )}
        </section>

        {/* 2. Tercih Öğrenimi */}
        <section
          className="rounded-2xl p-4 space-y-3"
          style={{ background: '#09090B', border: '1px solid #27272A' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain size={16} style={{ color: '#E4D5B7' }} />
              <div>
                <h3 className="text-sm font-semibold text-white">Tercih Öğrenimi</h3>
                <p className="text-xs text-zinc-500">Kaydettiğin ve giydiğin kombinlerden öğrenir</p>
              </div>
            </div>
            {(prefRows?.length || 0) > 0 && (
              <button
                onClick={resetPreferences}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-zinc-400 hover:text-white"
                style={{ background: '#18181B', border: '1px solid #27272A' }}
              >
                <RotateCcw size={11} />
                Sıfırla
              </button>
            )}
          </div>

          {topStyles.length === 0 && topColors.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Henüz profil oluşmadı. Kombin kaydettikçe veya &quot;Bugün Giydim&quot; dedikçe tercihlerin burada görünecek.
            </p>
          ) : (
            <div className="space-y-2">
              {topStyles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {topStyles.map(s => (
                    <span
                      key={s.label}
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium"
                      style={{ background: 'rgba(228,213,183,0.12)', color: '#E4D5B7' }}
                    >
                      {s.label} (+{s.score.toFixed(1)})
                    </span>
                  ))}
                </div>
              )}
              {topColors.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {topColors.map(c => (
                    <span
                      key={c.label}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px]"
                      style={{ background: '#18181B', color: '#D4D4D8', border: '1px solid #27272A' }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.hex }} />
                      {c.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. Veri Yedekleme & Geri Yükleme */}
        <section
          className="rounded-2xl p-4 space-y-3"
          style={{ background: '#09090B', border: '1px solid #27272A' }}
        >
          <div className="flex items-center gap-2">
            <Download size={16} style={{ color: '#E4D5B7' }} />
            <div>
              <h3 className="text-sm font-semibold text-white">Veri Yedekleme (.zip)</h3>
              <p className="text-xs text-zinc-500">Görseller + kombinler tek arşivde</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Geri yükleme modu</span>
            <div className="flex gap-1 p-0.5 rounded-lg" style={{ background: '#18181B', border: '1px solid #27272A' }}>
              {[
                { id: 'replace', label: 'Üzerine Yaz' },
                { id: 'merge',   label: 'Ekle' },
              ].map(m => (
                <button
                  key={m.id}
                  onClick={() => setRestoreMode(m.id)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium"
                  style={{
                    background: restoreMode === m.id ? '#E4D5B7' : 'transparent',
                    color: restoreMode === m.id ? '#09090B' : '#71717A',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleExport}
              disabled={backupBusy}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold"
              style={{ background: '#E4D5B7', color: '#09090B' }}
            >
              {backupBusy ? <Loader2 size={14} className="spinner" /> : <Download size={14} />}
              Yedek İndir
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={backupBusy}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
              style={{ background: '#18181B', color: '#FAFAFA', border: '1px solid #27272A' }}
            >
              <Upload size={14} />
              Yedek Yükle
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={handleImport}
          />

          {backupMsg && (
            <div
              className="flex items-start gap-2 p-2.5 rounded-xl text-xs"
              style={{
                background: backupMsg.type === 'ok' ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                color: backupMsg.type === 'ok' ? '#4ade80' : '#f87171',
              }}
            >
              {backupMsg.type === 'ok' ? <CheckCircle2 size={14} className="flex-shrink-0 mt-0.5" /> : <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />}
              <span>{backupMsg.text}</span>
            </div>
          )}
        </section>

        {/* 4. Capacitor Hazırlık Durumu */}
        <section
          className="rounded-2xl p-3.5 flex items-center justify-between gap-3"
          style={{ background: '#09090B', border: '1px solid #27272A' }}
        >
          <div className="flex items-center gap-2.5">
            <Smartphone size={16} style={{ color: '#E4D5B7' }} />
            <div>
              <p className="text-xs font-semibold text-white">Native Mobil Paket (Capacitor)</p>
              <p className="text-[11px] text-zinc-500">com.dolabim.gardirop · Android &amp; iOS uyumlu</p>
            </div>
          </div>
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
            style={{ background: 'rgba(34,197,94,0.14)', color: '#4ade80' }}
          >
            Hazır
          </span>
        </section>
      </div>
    </Modal>
  )
}
