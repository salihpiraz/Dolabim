import React, { useMemo, useState } from 'react'
import { logWearItems, recordPreferenceSignal } from '../db/database'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { CATEGORIES } from '../utils/outfitEngine'
import { getDailyOutfit } from '../utils/smartAdvisor'
import { Sparkles, RefreshCw, CalendarCheck, Check } from 'lucide-react'

export default function DailyOutfitWidget({ clothes, wearLogs, weather, prefMap, onSelectItem }) {
  const [variant, setVariant] = useState(0)
  const [worn, setWorn] = useState(false)

  const weatherProfile = weather?.profile || 'ilik'

  const recommendation = useMemo(
    () => getDailyOutfit(clothes || [], weatherProfile, wearLogs || [], variant, prefMap),
    [clothes, weatherProfile, wearLogs, variant, prefMap]
  )

  if (!clothes || clothes.length === 0 || recommendation.error || !recommendation.outfit) {
    return null
  }

  const { outfit, totalVariants } = recommendation

  async function handleWearToday() {
    await logWearItems(
      outfit.items.map(i => i.id),
      { style: outfit.styleId, weather: outfit.weatherId }
    )
    setWorn(true)
    setTimeout(() => setWorn(false), 2200)
  }

  async function handleSkip() {
    await recordPreferenceSignal({
      style: outfit.styleId,
      items: outfit.items,
      delta: -0.5,
    })
    setVariant(v => v + 1)
  }

  return (
    <div
      className="mt-3 rounded-2xl p-3.5 space-y-3 relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #18181B 0%, #1F1C18 100%)',
        border: '1px solid rgba(228,213,183,0.25)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles size={14} style={{ color: '#E4D5B7' }} />
          <span className="text-xs font-semibold text-white truncate">Bugünün Kombini</span>
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-semibold flex-shrink-0"
            style={{ background: 'rgba(228,213,183,0.14)', color: '#E4D5B7' }}
          >
            %{outfit.total}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {totalVariants > 1 && (
            <button
              onClick={handleSkip}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white transition-colors"
              style={{ background: '#27272A' }}
              title="Başka kombin öner"
            >
              <RefreshCw size={13} />
            </button>
          )}
          <button
            onClick={handleWearToday}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all"
            style={
              worn
                ? { background: 'rgba(34,197,94,0.18)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.35)' }
                : { background: '#E4D5B7', color: '#09090B' }
            }
          >
            {worn ? <Check size={12} /> : <CalendarCheck size={12} />}
            {worn ? 'Kaydedildi' : 'Bugün Giydim'}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {outfit.items.map(item => (
            <DailyThumb key={item.id} item={item} onClick={() => onSelectItem?.(item)} />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-400">
        <span>
          {outfit.styleLabel} · {weather ? `${weather.temp}°C ${weather.description}` : outfit.weatherLabel}
        </span>
        <span className="text-zinc-500">{outfit.items.length} parça</span>
      </div>
    </div>
  )
}

function DailyThumb({ item, onClick }) {
  const url = useBlobUrl(item)
  const [failedUrl, setFailedUrl] = useState(null)
  const showImg = Boolean(url && failedUrl !== url)
  const cat = CATEGORIES.find(c => c.id === item.category)

  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden flex items-center justify-center"
      style={{ background: '#09090B', border: '1px solid #27272A' }}
    >
      {showImg ? (
        <img src={url} alt={cat?.label} className="w-full h-full object-contain p-1" onError={() => setFailedUrl(url)} />
      ) : (
        <span className="text-lg">{cat?.emoji}</span>
      )}
    </button>
  )
}
