import React from 'react'
import { CATEGORIES, COLORS, STYLES } from '../utils/outfitEngine'
import { formatLastWorn } from '../db/database'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { PieChart, Palette, Layers, Clock, Award, Sparkles } from 'lucide-react'

export default function WardrobeAnalytics({ clothes, onSelectItem }) {
  if (!clothes || clothes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center px-6">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3"
          style={{ background: '#18181B', border: '1px solid #27272A' }}
        >
          <PieChart size={28} style={{ color: '#E4D5B7' }} />
        </div>
        <h3 className="text-base font-semibold text-white mb-1">Henüz Analiz Verisi Yok</h3>
        <p className="text-sm text-zinc-500">
          Dolabına birkaç parça eklediğinde renk ve kategori dağılımını burada görebilirsin.
        </p>
      </div>
    )
  }

  const total = clothes.length

  // Renk dağılımı
  const colorCounts = {}
  let neutralCount = 0
  for (const item of clothes) {
    if (item.color) {
      colorCounts[item.color] = (colorCounts[item.color] || 0) + 1
      const cObj = COLORS.find(c => c.id === item.color)
      if (cObj?.neutral) neutralCount++
    }
  }
  const colorStats = Object.entries(colorCounts)
    .map(([id, count]) => ({
      ...COLORS.find(c => c.id === id),
      id,
      count,
      pct: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)

  const topColor = colorStats[0]
  const neutralPct = Math.round((neutralCount / total) * 100)

  // Kategori dağılımı
  const categoryStats = CATEGORIES.map(cat => {
    const count = clothes.filter(c => c.category === cat.id).length
    return { ...cat, count, pct: Math.round((count / total) * 100) }
  })

  // Tarz dağılımı
  const styleStats = STYLES.map(st => {
    const count = clothes.filter(c => c.styles?.includes(st.id)).length
    return { ...st, count }
  }).sort((a, b) => b.count - a.count)

  // En çok giyilenler & hiç/uzun süredir giyilmeyenler
  const wornItems = [...clothes]
    .filter(c => (c.wearCount || 0) > 0)
    .sort((a, b) => (b.wearCount || 0) - (a.wearCount || 0))
    .slice(0, 4)

  const neglectedItems = clothes
    .filter(c => {
      const info = formatLastWorn(c.lastWornAt)
      return !c.lastWornAt || info.isStale
    })
    .slice(0, 4)

  return (
    <div className="space-y-4 pb-6 fade-in">
      {/* Özet İçgörü Kartı */}
      <div
        className="rounded-2xl p-4 relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #18181B 0%, #1F1C18 100%)',
          border: '1px solid rgba(228,213,183,0.22)',
        }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Sparkles size={15} style={{ color: '#E4D5B7' }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#E4D5B7' }}>
            Dolap Özeti
          </span>
        </div>
        <p className="text-sm text-zinc-200 leading-relaxed">
          {topColor ? (
            <>
              Dolabının <strong className="text-white">%{topColor.pct}</strong>&apos;i{' '}
              <strong style={{ color: '#E4D5B7' }}>{topColor.label}</strong> tonlarından oluşuyor.{' '}
            </>
          ) : null}
          Parçalarının <strong className="text-white">%{neutralPct}</strong>&apos;i her kombine uyum sağlayan nötr renklerde.
        </p>
      </div>

      {/* Renk Dağılımı */}
      <div
        className="rounded-2xl p-4 space-y-3"
        style={{ background: '#18181B', border: '1px solid #27272A' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette size={16} style={{ color: '#E4D5B7' }} />
            <h3 className="text-sm font-semibold text-white">Renk Dağılımı</h3>
          </div>
          <span className="text-xs text-zinc-500">{colorStats.length} farklı renk</span>
        </div>

        <div className="space-y-2.5">
          {colorStats.slice(0, 6).map(stat => (
            <div key={stat.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full border border-white/20"
                    style={{ background: stat.hex || '#71717A' }}
                  />
                  <span className="text-zinc-200 font-medium">{stat.label || stat.id}</span>
                </div>
                <span className="text-zinc-400">
                  {stat.count} parça · <strong className="text-white">%{stat.pct}</strong>
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: '#09090B' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(stat.pct, 4)}%`,
                    background: stat.id === 'siyah' ? '#52525B' : (stat.hex || '#E4D5B7'),
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Kategori Dağılımı */}
      <div
        className="rounded-2xl p-4 space-y-3"
        style={{ background: '#18181B', border: '1px solid #27272A' }}
      >
        <div className="flex items-center gap-2">
          <Layers size={16} style={{ color: '#E4D5B7' }} />
          <h3 className="text-sm font-semibold text-white">Kategori Dengesi</h3>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {categoryStats.map(cat => (
            <div
              key={cat.id}
              className="p-3 rounded-xl flex items-center justify-between"
              style={{ background: '#09090B', border: '1px solid #27272A' }}
            >
              <div>
                <p className="text-xs text-zinc-400">{cat.label}</p>
                <p className="text-lg font-bold text-white leading-tight mt-0.5">{cat.count}</p>
              </div>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: cat.count > 0 ? 'rgba(228,213,183,0.12)' : 'rgba(239,68,68,0.12)',
                  color: cat.count > 0 ? '#E4D5B7' : '#f87171',
                }}
              >
                %{cat.pct}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Tarz Profili */}
      {styleStats.some(s => s.count > 0) && (
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: '#18181B', border: '1px solid #27272A' }}
        >
          <h3 className="text-sm font-semibold text-white">Tarz Dağılımı</h3>
          <div className="flex flex-wrap gap-2">
            {styleStats.filter(s => s.count > 0).map(st => (
              <div
                key={st.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs"
                style={{ background: '#09090B', border: '1px solid #27272A' }}
              >
                <span className="text-zinc-300 font-medium">{st.label}</span>
                <span className="font-bold" style={{ color: '#E4D5B7' }}>{st.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* En Çok Giyilenler */}
      {wornItems.length > 0 && (
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: '#18181B', border: '1px solid #27272A' }}
        >
          <div className="flex items-center gap-2">
            <Award size={16} style={{ color: '#E4D5B7' }} />
            <h3 className="text-sm font-semibold text-white">Favori Parçaların</h3>
          </div>
          <div className="flex gap-2.5 overflow-x-auto scrollbar-none pb-1">
            {wornItems.map(item => (
              <MiniThumb
                key={item.id}
                item={item}
                badge={`${item.wearCount}x`}
                onClick={() => onSelectItem(item)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Hiç / Uzun Süredir Giyilmeyenler */}
      {neglectedItems.length > 0 && (
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{ background: '#18181B', border: '1px solid #27272A' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={16} style={{ color: '#fbbf24' }} />
              <h3 className="text-sm font-semibold text-white">Dolapta Bekleyenler</h3>
            </div>
            <span className="text-[11px] text-zinc-500">Değerlendirmeyi unutma</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto scrollbar-none pb-1">
            {neglectedItems.map(item => {
              const info = formatLastWorn(item.lastWornAt)
              return (
                <MiniThumb
                  key={item.id}
                  item={item}
                  badge={info.days ? `${info.days}g` : 'Yeni'}
                  onClick={() => onSelectItem(item)}
                />
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function MiniThumb({ item, badge, onClick }) {
  const url = useBlobUrl(item.imageBlob)

  return (
    <button
      onClick={onClick}
      className="relative flex-shrink-0 w-20 h-20 rounded-xl overflow-hidden"
      style={{ background: '#09090B', border: '1px solid #27272A' }}
    >
      {url && <img src={url} alt="" className="w-full h-full object-contain p-1.5" />}
      <span
        className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold"
        style={{ background: 'rgba(9,9,11,0.85)', color: '#E4D5B7', border: '1px solid #27272A' }}
      >
        {badge}
      </span>
    </button>
  )
}
