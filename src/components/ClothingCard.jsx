import React, { useState } from 'react'
import { db, formatLastWorn, logWearItems } from '../db/database'
import { COLORS, CATEGORIES, STYLES, WEATHERS } from '../utils/outfitEngine'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { Trash2, X, CalendarCheck, Clock, Check } from 'lucide-react'

export default function ClothingCard({ item, onClick }) {
  const url = useBlobUrl(item)
  const [failedUrl, setFailedUrl] = useState(null)
  const showImg = Boolean(url && failedUrl !== url)

  const color = COLORS.find(c => c.id === item.color)
  const category = CATEGORIES.find(c => c.id === item.category)
  const wornInfo = formatLastWorn(item.lastWornAt)

  return (
    <div
      onClick={onClick}
      className="relative cursor-pointer rounded-2xl overflow-hidden aspect-square fade-in"
      style={{ background: '#18181B', border: '1px solid #27272A' }}
    >
      {/* Son giyilme rozeti */}
      {(wornInfo.isToday || wornInfo.isStale) && (
        <div
          className="absolute top-2 right-2 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
          style={
            wornInfo.isToday
              ? {
                  background: 'rgba(228,213,183,0.18)',
                  color: '#E4D5B7',
                  border: '1px solid rgba(228,213,183,0.35)',
                }
              : {
                  background: 'rgba(245,158,11,0.16)',
                  color: '#fbbf24',
                  border: '1px solid rgba(245,158,11,0.3)',
                }
          }
        >
          {wornInfo.isToday ? <Check size={10} strokeWidth={2.5} /> : <Clock size={10} />}
          <span>{wornInfo.isToday ? 'Bugün' : `${wornInfo.days}g`}</span>
        </div>
      )}

      {showImg ? (
        <img
          src={url}
          alt={category?.label}
          className="w-full h-full object-contain p-2"
          draggable={false}
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-5xl">
          {category?.emoji}
        </div>
      )}
      <div
        className="absolute bottom-0 left-0 right-0 p-2 flex items-center justify-between gap-1.5"
        style={{ background: 'linear-gradient(to top, rgba(9,9,11,0.92) 0%, transparent 100%)' }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {color && (
            <span
              className="w-3 h-3 rounded-full border border-white/20 flex-shrink-0"
              style={{ background: color.hex }}
            />
          )}
          <span className="text-xs text-zinc-300 truncate">{category?.label}</span>
        </div>
        {item.lastWornAt && !wornInfo.isToday && (
          <span className="text-[10px] text-zinc-500 flex-shrink-0">{wornInfo.text}</span>
        )}
      </div>
    </div>
  )
}

export function ClothingDetailModal({ item, onClose }) {
  const url = useBlobUrl(item)
  const [failedUrl, setFailedUrl] = useState(null)
  const showImg = Boolean(url && failedUrl !== url)
  const [wornJustNow, setWornJustNow] = useState(false)
  const [savingWear, setSavingWear] = useState(false)
  const [localLastWorn, setLocalLastWorn] = useState(item.lastWornAt)
  const [localWearCount, setLocalWearCount] = useState(item.wearCount || 0)

  const color = COLORS.find(c => c.id === item.color)
  const category = CATEGORIES.find(c => c.id === item.category)
  const styleLabels = (item.styles || [])
    .map(s => STYLES.find(x => x.id === s)?.label)
    .filter(Boolean)
  const weatherLabels = (item.weather || [])
    .map(w => WEATHERS.find(x => x.id === w)?.label)
    .filter(Boolean)
  const wornInfo = formatLastWorn(localLastWorn)

  async function handleWearToday() {
    if (savingWear) return
    setSavingWear(true)
    try {
      await logWearItems([item.id])
      setLocalLastWorn(new Date())
      setLocalWearCount(c => c + 1)
      setWornJustNow(true)
      setTimeout(() => setWornJustNow(false), 2000)
    } finally {
      setSavingWear(false)
    }
  }

  async function handleDelete() {
    await db.clothes.delete(item.id)
    onClose()
  }

  return (
    <div className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Kıyafet Detayı</h2>
        <button
          onClick={onClose}
          className="p-2 rounded-full"
          style={{ background: '#27272A' }}
        >
          <X size={16} className="text-zinc-400" />
        </button>
      </div>

      <div
        className="rounded-2xl overflow-hidden aspect-square max-h-64 mx-auto"
        style={{ background: '#09090B', border: '1px solid #27272A' }}
      >
        {showImg ? (
          <img
            src={url}
            alt=""
            className="w-full h-full object-contain p-4"
            onError={() => setFailedUrl(url)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-7xl">
            {category?.emoji}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <Row label="Kategori" value={category?.label} />
        {color && (
          <div
            className="flex items-center justify-between py-2 border-b"
            style={{ borderColor: '#27272A' }}
          >
            <span className="text-sm text-zinc-400">Renk</span>
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full border border-white/20"
                style={{ background: color.hex }}
              />
              <span className="text-sm text-white">{color.label}</span>
            </div>
          </div>
        )}
        {styleLabels.length > 0 && (
          <Row label="Tarz" value={styleLabels.join(', ')} />
        )}
        {weatherLabels.length > 0 && (
          <Row label="Hava" value={weatherLabels.join(', ')} />
        )}
        <Row
          label="Son Giyilme"
          value={wornInfo.text}
          valueColor={wornInfo.isToday ? '#E4D5B7' : wornInfo.isStale ? '#fbbf24' : '#FAFAFA'}
        />
        <Row label="Toplam Giyilme" value={`${localWearCount} kez`} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          onClick={handleWearToday}
          className="flex items-center justify-center gap-2 py-3 rounded-2xl font-semibold text-sm transition-all"
          style={
            wornJustNow
              ? {
                  background: 'rgba(34,197,94,0.18)',
                  color: '#4ade80',
                  border: '1px solid rgba(34,197,94,0.35)',
                }
              : {
                  background: 'linear-gradient(135deg,#E4D5B7,#C8B99A)',
                  color: '#09090B',
                }
          }
        >
          {wornJustNow ? <Check size={16} /> : <CalendarCheck size={16} />}
          {wornJustNow ? 'Kaydedildi' : 'Bugün Giydim'}
        </button>

        <button
          onClick={handleDelete}
          className="flex items-center justify-center gap-2 py-3 rounded-2xl font-medium text-sm transition-colors"
          style={{
            background: 'rgba(239,68,68,0.12)',
            color: '#f87171',
            border: '1px solid rgba(239,68,68,0.28)',
          }}
        >
          <Trash2 size={16} />
          Kıyafeti Sil
        </button>
      </div>
    </div>
  )
}

function Row({ label, value, valueColor = '#FAFAFA' }) {
  return (
    <div
      className="flex items-center justify-between py-2 border-b"
      style={{ borderColor: '#27272A' }}
    >
      <span className="text-sm text-zinc-400">{label}</span>
      <span className="text-sm font-medium" style={{ color: valueColor }}>{value}</span>
    </div>
  )
}
