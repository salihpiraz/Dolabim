import React, { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getTodayKey, logWearItems } from '../db/database'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { CATEGORIES, STYLES, WEATHERS } from '../utils/outfitEngine'
import Modal from './Modal'
import { CalendarDays, Plus, Trash2, Check, Sparkles } from 'lucide-react'

export default function WearLogView({ clothes, onSelectItem }) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])

  const wearLogs = useLiveQuery(
    () => db.wearLogs.orderBy('createdAt').reverse().toArray(),
    []
  )

  const todayKey = getTodayKey()
  const todayLogs = (wearLogs || []).filter(log => log.dateKey === todayKey)

  function togglePick(id) {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  async function handleLogSelected() {
    if (selectedIds.length === 0) return
    await logWearItems(selectedIds)
    setSelectedIds([])
    setPickerOpen(false)
  }

  async function handleDeleteLog(logId) {
    await db.wearLogs.delete(logId)
  }

  function formatDateHeading(dateKey) {
    if (dateKey === todayKey) return 'Bugün'
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    if (dateKey === getTodayKey(yesterday)) return 'Dün'
    const [y, m, d] = dateKey.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      weekday: 'short',
    })
  }

  // Tarihe göre grupla
  const grouped = []
  const byDate = {}
  for (const log of (wearLogs || [])) {
    if (!byDate[log.dateKey]) {
      byDate[log.dateKey] = []
      grouped.push({ dateKey: log.dateKey, logs: byDate[log.dateKey] })
    }
    byDate[log.dateKey].push(log)
  }

  return (
    <div className="space-y-4 pb-6 fade-in">
      {/* Bugün Kartı */}
      <div
        className="rounded-2xl p-4 flex items-center justify-between gap-3"
        style={{
          background: 'linear-gradient(135deg, #18181B 0%, #1F1C18 100%)',
          border: '1px solid rgba(228,213,183,0.22)',
        }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#E4D5B7' }}>
            Bugün Ne Giydim
          </p>
          <p className="text-sm text-zinc-300">
            {todayLogs.length > 0
              ? `Bugün ${todayLogs.length} kayıt eklendi.`
              : 'Bugün giydiğin parçaları kaydet.'}
          </p>
        </div>

        <button
          onClick={() => { setSelectedIds([]); setPickerOpen(true) }}
          disabled={!clothes || clothes.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold flex-shrink-0 transition-all"
          style={{
            background: clothes?.length ? 'linear-gradient(135deg,#E4D5B7,#C8B99A)' : '#27272A',
            color: clothes?.length ? '#09090B' : '#52525B',
          }}
        >
          <Plus size={14} strokeWidth={2.5} />
          Kaydet
        </button>
      </div>

      {/* Geçmiş Listesi */}
      {!wearLogs || wearLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center px-6">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3"
            style={{ background: '#18181B', border: '1px solid #27272A' }}
          >
            <CalendarDays size={28} style={{ color: '#E4D5B7' }} />
          </div>
          <h3 className="text-base font-semibold text-white mb-1">Giyim Günlüğün Boş</h3>
          <p className="text-sm text-zinc-500">
            Kıyafet detayından veya kombin kartından &quot;Bugün Giydim&quot;e basarak günlük tutmaya başla.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(group => (
            <div key={group.dateKey} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#E4D5B7' }}>
                  {formatDateHeading(group.dateKey)}
                </span>
                <div className="flex-1 h-px" style={{ background: '#27272A' }} />
              </div>

              {group.logs.map(log => {
                const items = (log.itemIds || [])
                  .map(id => clothes?.find(c => c.id === id))
                  .filter(Boolean)
                const styleLabel = STYLES.find(s => s.id === log.style)?.label
                const weatherLabel = WEATHERS.find(w => w.id === log.weather)?.label

                return (
                  <div
                    key={log.id}
                    className="rounded-2xl p-3.5 space-y-2.5"
                    style={{ background: '#18181B', border: '1px solid #27272A' }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-400">
                          {new Date(log.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {(styleLabel || weatherLabel) && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px]"
                            style={{ background: '#27272A', color: '#E4D5B7' }}
                          >
                            <Sparkles size={10} />
                            {[styleLabel, weatherLabel].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteLog(log.id)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {items.length > 0 ? (
                      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
                        {items.map(item => (
                          <LogThumb key={item.id} item={item} onClick={() => onSelectItem(item)} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-600">Bu kayıttaki parçalar silinmiş.</p>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}

      {/* Parça Seçim Modalı */}
      {pickerOpen && (
        <Modal onClose={() => setPickerOpen(false)} title="Bugün Ne Giydin?">
          <div className="p-4 space-y-4">
            <p className="text-xs text-zinc-400">
              Bugün giydiğin parçaları seç ({selectedIds.length} seçili)
            </p>
            <div className="grid grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {(clothes || []).map(item => (
                <PickerCard
                  key={item.id}
                  item={item}
                  selected={selectedIds.includes(item.id)}
                  onToggle={() => togglePick(item.id)}
                />
              ))}
            </div>
            <button
              onClick={handleLogSelected}
              disabled={selectedIds.length === 0}
              className="w-full py-3.5 rounded-2xl font-semibold text-sm transition-all"
              style={{
                background: selectedIds.length > 0 ? 'linear-gradient(135deg,#E4D5B7,#C8B99A)' : '#27272A',
                color: selectedIds.length > 0 ? '#09090B' : '#52525B',
              }}
            >
              Giyim Günlüğüne Kaydet ({selectedIds.length})
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function LogThumb({ item, onClick }) {
  const url = useBlobUrl(item)
  const [failedUrl, setFailedUrl] = useState(null)
  const showImg = Boolean(url && failedUrl !== url)
  const cat = CATEGORIES.find(c => c.id === item.category)

  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 w-16 h-16 rounded-xl overflow-hidden flex items-center justify-center"
      style={{ background: '#09090B', border: '1px solid #27272A' }}
    >
      {showImg ? (
        <img src={url} alt={cat?.label} className="w-full h-full object-contain p-1" onError={() => setFailedUrl(url)} />
      ) : (
        <span className="text-xl">{cat?.emoji}</span>
      )}
    </button>
  )
}

function PickerCard({ item, selected, onToggle }) {
  const url = useBlobUrl(item)
  const [failedUrl, setFailedUrl] = useState(null)
  const showImg = Boolean(url && failedUrl !== url)
  const cat = CATEGORIES.find(c => c.id === item.category)

  return (
    <button
      onClick={onToggle}
      className="relative aspect-square rounded-xl overflow-hidden transition-all"
      style={{
        background: '#09090B',
        border: selected ? '2px solid #E4D5B7' : '1px solid #27272A',
      }}
    >
      {showImg ? (
        <img src={url} alt={cat?.label} className="w-full h-full object-contain p-1.5" onError={() => setFailedUrl(url)} />
      ) : (
        <span className="text-2xl">{cat?.emoji}</span>
      )}
      {selected && (
        <div
          className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center"
          style={{ background: '#E4D5B7', color: '#09090B' }}
        >
          <Check size={12} strokeWidth={3} />
        </div>
      )}
    </button>
  )
}
