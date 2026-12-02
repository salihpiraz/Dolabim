import React, { useMemo, useState } from 'react'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { CATEGORIES } from '../utils/outfitEngine'
import { analyzeMissingPieces, buildCapsuleWardrobe } from '../utils/smartAdvisor'
import { useNav } from '../context/NavContext'
import { ShoppingBag, Briefcase, Plus, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react'

const CAPSULE_SIZES = [8, 12, 15, 20]

export default function CapsuleAndMissingView({ clothes }) {
  const { setTab } = useNav()
  const [capsuleSize, setCapsuleSize] = useState(12)

  const missingSuggestions = useMemo(
    () => analyzeMissingPieces(clothes || []),
    [clothes]
  )

  const capsule = useMemo(
    () => buildCapsuleWardrobe(clothes || [], capsuleSize),
    [clothes, capsuleSize]
  )

  if (!clothes || clothes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center px-6">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3"
          style={{ background: '#18181B', border: '1px solid #27272A' }}
        >
          <Briefcase size={28} style={{ color: '#E4D5B7' }} />
        </div>
        <h3 className="text-base font-semibold text-white mb-1">Akıllı Asistan Hazır</h3>
        <p className="text-sm text-zinc-500 mb-4">
          Dolabına kıyafet ekledikçe eksik parçalarını ve en verimli kapsül gardırobunu hesaplayacağız.
        </p>
        <button
          onClick={() => setTab('add')}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold"
          style={{ background: '#E4D5B7', color: '#09090B' }}
        >
          İlk Parçanı Ekle
        </button>
      </div>
    )
  }

  return (
    <div className="px-4 py-5 space-y-6 fade-in">
      {/* ── Eksik Parça Zekası ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag size={16} style={{ color: '#E4D5B7' }} />
            <h2 className="text-sm font-semibold text-white">Dolabını Tamamla</h2>
          </div>
          <span className="text-[11px] text-zinc-500">En yüksek kombin katkısı</span>
        </div>

        {missingSuggestions.length === 0 ? (
          <div
            className="p-4 rounded-2xl text-xs text-zinc-400"
            style={{ background: '#18181B', border: '1px solid #27272A' }}
          >
            Temel kategorilerin dengeli görünüyor!
          </div>
        ) : (
          <div className="space-y-2.5">
            {missingSuggestions.map((rec, idx) => (
              <div
                key={`${rec.category}-${rec.color}-${idx}`}
                className="rounded-2xl p-3.5 flex items-center justify-between gap-3"
                style={{
                  background: '#18181B',
                  border: rec.isCriticalMissing
                    ? '1px solid rgba(251,191,36,0.35)'
                    : '1px solid #27272A',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full flex-shrink-0 border border-white/20"
                    style={{ background: rec.colorHex }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-white truncate">
                        {rec.colorLabel} {rec.categoryLabel}
                      </p>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0"
                        style={{ background: 'rgba(228,213,183,0.14)', color: '#E4D5B7' }}
                      >
                        +{rec.unlockedCount} kombin
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5 leading-snug">{rec.reason}</p>
                  </div>
                </div>

                <button
                  onClick={() => setTab('add')}
                  className="p-2 rounded-xl flex-shrink-0"
                  style={{ background: '#27272A', color: '#E4D5B7' }}
                  title="Bu parçayı ekle"
                >
                  <Plus size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Kapsül Gardırop Asistanı ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase size={16} style={{ color: '#E4D5B7' }} />
            <h2 className="text-sm font-semibold text-white">Kapsül Gardırop Asistanı</h2>
          </div>
        </div>

        <div
          className="rounded-2xl p-4 space-y-4"
          style={{
            background: 'linear-gradient(135deg, #18181B 0%, #1C1A18 100%)',
            border: '1px solid #2E2C2A',
          }}
        >
          {/* Parça Sayısı Seçici */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-400">Hedef Parça Sayısı</span>
            <div className="flex gap-1.5">
              {CAPSULE_SIZES.map(sz => (
                <button
                  key={sz}
                  onClick={() => setCapsuleSize(sz)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
                  style={{
                    background: capsuleSize === sz ? '#E4D5B7' : '#09090B',
                    color: capsuleSize === sz ? '#09090B' : '#71717A',
                    border: capsuleSize === sz ? 'none' : '1px solid #27272A',
                  }}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Sonuç Özeti */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl" style={{ background: '#09090B', border: '1px solid #27272A' }}>
              <p className="text-[11px] text-zinc-500">Seçilen Çekirdek</p>
              <p className="text-xl font-bold text-white mt-0.5">
                {capsule.items.length} <span className="text-xs font-normal text-zinc-500">parça</span>
              </p>
            </div>
            <div className="p-3 rounded-xl" style={{ background: '#09090B', border: '1px solid #27272A' }}>
              <p className="text-[11px] text-zinc-500">Üretilen Kombin</p>
              <p className="text-xl font-bold mt-0.5 flex items-center gap-1" style={{ color: '#E4D5B7' }}>
                <Sparkles size={15} />
                {capsule.totalCombos}
              </p>
            </div>
          </div>

          {/* Hava Koşulu Kapsamı */}
          <div className="space-y-1.5">
            <p className="text-[11px] text-zinc-500">Hava Koşulu Kapsamı</p>
            <div className="grid grid-cols-4 gap-1.5">
              {capsule.weatherCoverage.map(w => (
                <div
                  key={w.id}
                  className="flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[11px] font-medium"
                  style={{
                    background: w.covered ? 'rgba(34,197,94,0.12)' : '#09090B',
                    color: w.covered ? '#4ade80' : '#52525B',
                    border: w.covered ? '1px solid rgba(34,197,94,0.28)' : '1px solid #27272A',
                  }}
                >
                  {w.covered ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                  <span>{w.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Kapsül Parça Izgarası */}
          <div className="grid grid-cols-4 gap-2 pt-1">
            {capsule.items.map(item => (
              <CapsuleThumb key={item.id} item={item} />
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

function CapsuleThumb({ item }) {
  const url = useBlobUrl(item.imageBlob)
  const cat = CATEGORIES.find(c => c.id === item.category)

  return (
    <div
      className="relative aspect-square rounded-xl overflow-hidden flex items-center justify-center"
      style={{ background: '#09090B', border: '1px solid #27272A' }}
    >
      {url ? (
        <img src={url} alt={cat?.label} className="w-full h-full object-contain p-1" />
      ) : (
        <span className="text-xl">{cat?.emoji}</span>
      )}
      <span
        className="absolute bottom-0 left-0 right-0 text-[9px] text-center py-0.5 text-zinc-300 truncate px-1"
        style={{ background: 'rgba(9,9,11,0.8)' }}
      >
        {cat?.label}
      </span>
    </div>
  )
}
