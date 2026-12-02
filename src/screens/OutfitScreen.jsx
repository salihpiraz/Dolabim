import React, { useState, useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, logWearItems, buildPrefMapFromRows, recordPreferenceSignal } from '../db/database'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { STYLES, WEATHERS, generateOutfits, CATEGORIES } from '../utils/outfitEngine'
import { exportOutfitToPng } from '../utils/outfitExporter'
import { useLiveWeather } from '../hooks/useLiveWeather'
import WeatherBanner from '../components/WeatherBanner'
import CapsuleAndMissingView from '../components/CapsuleAndMissingView'
import {
  Sparkles,
  Loader2,
  Heart,
  AlertTriangle,
  Share2,
  CalendarCheck,
  Check,
  Trash2,
} from 'lucide-react'

export default function OutfitScreen() {
  const [selectedStyle, setSelectedStyle] = useState('')
  const [selectedWeather, setSelectedWeather] = useState('')
  const [manualWeatherSet, setManualWeatherSet] = useState(false)
  const [outfits, setOutfits] = useState(null)
  const [missingCategories, setMissingCategories] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [activeTab, setActiveTab] = useState('suggest') // suggest | smart | saved

  const clothes = useLiveQuery(() => db.clothes.toArray())
  const savedOutfits = useLiveQuery(() => db.savedOutfits.orderBy('createdAt').reverse().toArray())
  const prefRows = useLiveQuery(() => db.preferences.toArray(), [])
  const prefMap = useMemo(() => buildPrefMapFromRows(prefRows || []), [prefRows])
  const { weather: liveWeather, loading: weatherLoading, error: weatherError, refresh: refreshWeather, selectCity, useGpsLocation } = useLiveWeather()

  useEffect(() => {
    if (liveWeather?.profile && !manualWeatherSet) {
      setSelectedWeather(liveWeather.profile)
    }
  }, [liveWeather, manualWeatherSet])

  function handleSelectWeather(wId) {
    setManualWeatherSet(true)
    setSelectedWeather(wId)
  }

  async function handleGenerate() {
    if (!selectedStyle || !selectedWeather) return
    setGenerating(true)
    setOutfits(null)
    setMissingCategories(null)

    await new Promise(r => setTimeout(r, 300))

    const result = generateOutfits(clothes || [], selectedStyle, selectedWeather, prefMap)
    if (result.error) {
      setMissingCategories(result.error)
    } else {
      setOutfits(result.outfits)
    }
    setGenerating(false)
  }

  async function handleSaveOutfit(outfit) {
    await db.savedOutfits.add({
      itemIds: outfit.items.map(i => i.id),
      style: selectedStyle,
      weather: selectedWeather,
      score: outfit.total,
      createdAt: new Date(),
    })
    await recordPreferenceSignal({
      style: selectedStyle,
      items: outfit.items,
      delta: 2,
    })
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 pb-3 safe-top-header" style={{ borderBottom: '1px solid #27272A' }}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-white">Kombinle</h1>
            <p className="text-sm text-zinc-500 mt-1">Akıllı kombin &amp; kapsül asistanı</p>
          </div>
          <WeatherBanner
            weather={liveWeather}
            loading={weatherLoading}
            error={weatherError}
            onSelectCity={selectCity}
            onUseGps={useGpsLocation}
            onRefresh={() => refreshWeather(undefined, true)}
          />
        </div>
        {/* Sub tabs */}
        <div className="flex gap-1 mt-3 overflow-x-auto scrollbar-none">
          {[
            { id: 'suggest', label: 'Öneri' },
            { id: 'smart',   label: 'Kapsül & Eksik' },
            { id: 'saved',   label: 'Kaydedilenler' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all"
              style={{
                background: activeTab === t.id ? '#E4D5B7' : 'transparent',
                color: activeTab === t.id ? '#09090B' : '#71717A',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-6">
        {activeTab === 'suggest' && (
          <SuggestTab
            selectedStyle={selectedStyle} setSelectedStyle={setSelectedStyle}
            selectedWeather={selectedWeather} setSelectedWeather={handleSelectWeather}
            liveWeather={liveWeather}
            onGenerate={handleGenerate}
            generating={generating}
            outfits={outfits}
            missingCategories={missingCategories}
            onSave={handleSaveOutfit}
          />
        )}
        {activeTab === 'smart' && (
          <CapsuleAndMissingView clothes={clothes} />
        )}
        {activeTab === 'saved' && (
          <SavedTab savedOutfits={savedOutfits} clothes={clothes} />
        )}
      </div>
    </div>
  )
}

function SuggestTab({
  selectedStyle, setSelectedStyle, selectedWeather, setSelectedWeather,
  liveWeather, onGenerate, generating, outfits, missingCategories, onSave,
}) {
  const canGenerate = selectedStyle && selectedWeather

  return (
    <div className="px-4 py-5 space-y-5">
      {/* Tarz Seçimi */}
      <section>
        <p className="text-sm font-semibold text-zinc-300 mb-2">Tarz</p>
        <div className="flex flex-wrap gap-2">
          {STYLES.map(s => (
            <button
              key={s.id}
              onClick={() => setSelectedStyle(s.id)}
              className="px-3 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: selectedStyle === s.id ? 'rgba(228,213,183,0.15)' : '#18181B',
                color: selectedStyle === s.id ? '#E4D5B7' : '#71717A',
                border: selectedStyle === s.id ? '1px solid rgba(228,213,183,0.4)' : '1px solid #27272A',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      {/* Hava Durumu Seçimi */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-zinc-300">Hava Durumu</p>
          {liveWeather && selectedWeather === liveWeather.profile && (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium"
              style={{ background: 'rgba(228,213,183,0.12)', color: '#E4D5B7' }}
            >
              Canlı: {liveWeather.city} {liveWeather.temp}°C
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {WEATHERS.map(w => (
            <button
              key={w.id}
              onClick={() => setSelectedWeather(w.id)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{
                background: selectedWeather === w.id ? 'rgba(228,213,183,0.15)' : '#18181B',
                color: selectedWeather === w.id ? '#E4D5B7' : '#71717A',
                border: selectedWeather === w.id ? '1px solid rgba(228,213,183,0.4)' : '1px solid #27272A',
              }}
            >
              <span className="text-base">{w.emoji}</span>
              {w.label}
            </button>
          ))}
        </div>
      </section>

      {/* Buton */}
      <button
        onClick={onGenerate}
        disabled={!canGenerate || generating}
        className="w-full py-4 rounded-2xl font-semibold text-base transition-all flex items-center justify-center gap-2"
        style={{
          background: canGenerate && !generating ? '#E4D5B7' : '#27272A',
          color: canGenerate && !generating ? '#09090B' : '#52525B',
        }}
      >
        {generating ? (
          <><Loader2 size={20} className="spinner" /> Kombinler hesaplanıyor…</>
        ) : (
          <><Sparkles size={20} /> Kombin Oluştur</>
        )}
      </button>

      {/* Eksik Kategori Uyarısı */}
      {missingCategories && (
        <div
          className="flex flex-col gap-2 p-4 rounded-2xl"
          style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.2)' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} style={{ color: '#fbbf24' }} />
            <p className="text-sm font-semibold" style={{ color: '#fbbf24' }}>Yetersiz Dolap</p>
          </div>
          <p className="text-sm text-zinc-400">
            Kombin oluşturmak için şu kategorilerden kıyafet eklemelisin:
          </p>
          <div className="flex flex-wrap gap-2">
            {missingCategories.map(cat => (
              <span key={cat} className="px-2.5 py-1 rounded-lg text-xs font-medium"
                style={{ background: 'rgba(234,179,8,0.15)', color: '#fbbf24' }}>
                {cat}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Kombin Kartları */}
      {outfits && outfits.length === 0 && (
        <div className="text-center py-8 text-zinc-500 text-sm">Uygun kombin bulunamadı.</div>
      )}
      {outfits && outfits.map((outfit, i) => (
        <OutfitCard
          key={i}
          outfit={outfit}
          rank={i + 1}
          styleId={selectedStyle}
          weatherId={selectedWeather}
          onSave={() => onSave(outfit)}
        />
      ))}
    </div>
  )
}

function OutfitCard({ outfit, rank, styleId, weatherId, onSave }) {
  const [saved, setSaved] = useState(false)
  const [worn, setWorn] = useState(false)
  const [exporting, setExporting] = useState(false)

  const styleLabel = STYLES.find(s => s.id === styleId)?.label
  const weatherLabel = WEATHERS.find(w => w.id === weatherId)?.label

  async function handleSave() {
    await onSave()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function handleWearToday() {
    await logWearItems(
      outfit.items.map(i => i.id),
      { style: styleId, weather: weatherId }
    )
    setWorn(true)
    setTimeout(() => setWorn(false), 2200)
  }

  async function handleExport() {
    setExporting(true)
    try {
      await exportOutfitToPng({
        items: outfit.items,
        score: outfit.total,
        styleLabel,
        weatherLabel,
        tags: outfit.tags,
      })
    } finally {
      setExporting(false)
    }
  }

  const scoreColor = outfit.total >= 80 ? '#4ade80' : outfit.total >= 60 ? '#E4D5B7' : '#94a3b8'

  return (
    <div
      className="rounded-2xl p-4 space-y-3 fade-in"
      style={{ background: '#18181B', border: '1px solid #27272A' }}
    >
      {/* Başlık */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: 'rgba(228,213,183,0.15)', color: '#E4D5B7' }}
          >
            {rank}
          </span>
          <span className="text-sm font-semibold text-white">Kombin {rank}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div
            className="px-2.5 py-1 rounded-full text-xs font-bold"
            style={{ background: 'rgba(228,213,183,0.1)', color: scoreColor }}
          >
            %{outfit.total}
          </div>
          <button
            onClick={handleSave}
            title="Favorilere Kaydet"
            className="p-2 rounded-xl transition-all"
            style={{ background: saved ? 'rgba(239,68,68,0.15)' : '#27272A' }}
          >
            <Heart size={16} style={{ color: saved ? '#f87171' : '#71717A' }} fill={saved ? '#f87171' : 'none'} />
          </button>
        </div>
      </div>

      {/* Kıyafetler */}
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
        {outfit.items.map(item => (
          <ClothingMini key={item.id} item={item} />
        ))}
      </div>

      {/* Puan detayı */}
      <div className="grid grid-cols-3 gap-2">
        <ScorePill label="Tarz" score={outfit.styleScore} max={40} />
        <ScorePill label="Renk" score={outfit.colorScore} max={35} />
        <ScorePill label="Hava" score={outfit.weatherScore} max={25} />
      </div>

      {/* Etiketler */}
      {outfit.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {outfit.tags.map((tag, i) => (
            <span
              key={i}
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: '#27272A', color: '#A1A1AA' }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Aksiyonlar: Bugün Giydim & PNG Paylaş */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          onClick={handleWearToday}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold transition-all"
          style={
            worn
              ? { background: 'rgba(34,197,94,0.16)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }
              : { background: 'rgba(228,213,183,0.12)', color: '#E4D5B7', border: '1px solid rgba(228,213,183,0.28)' }
          }
        >
          {worn ? <Check size={14} /> : <CalendarCheck size={14} />}
          {worn ? 'Günlüğe Eklendi' : 'Bugün Bunu Giydim'}
        </button>

        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium transition-all"
          style={{ background: '#27272A', color: '#D4D4D8' }}
        >
          {exporting ? <Loader2 size={14} className="spinner" /> : <Share2 size={14} />}
          {exporting ? 'Hazırlanıyor…' : 'PNG Paylaş'}
        </button>
      </div>
    </div>
  )
}

function ClothingMini({ item }) {
  const url = useBlobUrl(item)
  const cat = CATEGORIES.find(c => c.id === item.category)

  return (
    <div
      className="flex-shrink-0 w-16 h-16 rounded-xl flex items-center justify-center overflow-hidden"
      style={{ background: '#09090B', border: '1px solid #27272A' }}
    >
      {url ? (
        <img src={url} alt="" className="w-full h-full object-contain p-1" />
      ) : (
        <span className="text-2xl">{cat?.emoji}</span>
      )}
    </div>
  )
}

function ScorePill({ label, score, max }) {
  const pct = Math.round((score / max) * 100)
  const color = pct >= 75 ? '#4ade80' : pct >= 50 ? '#E4D5B7' : '#71717A'
  return (
    <div className="flex flex-col items-center gap-1 p-2 rounded-xl" style={{ background: '#09090B' }}>
      <span className="text-xs text-zinc-500">{label}</span>
      <span className="text-sm font-bold" style={{ color }}>{score}/{max}</span>
    </div>
  )
}

function SavedTab({ savedOutfits, clothes }) {
  if (!savedOutfits || savedOutfits.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-6">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3"
          style={{ background: '#18181B', border: '1px solid #27272A' }}>
          <Heart size={28} style={{ color: '#E4D5B7' }} />
        </div>
        <h3 className="text-base font-semibold text-white mb-1">Kayıtlı Kombin Yok</h3>
        <p className="text-sm text-zinc-500">Beğendiğin kombinleri kalp ikonuna basarak kaydet.</p>
      </div>
    )
  }

  return (
    <div className="px-4 py-5 space-y-3">
      {savedOutfits.map(outfit => (
        <SavedOutfitCard key={outfit.id} outfit={outfit} clothes={clothes} />
      ))}
    </div>
  )
}

function SavedOutfitCard({ outfit, clothes }) {
  const [worn, setWorn] = useState(false)
  const [exporting, setExporting] = useState(false)

  const items = (outfit.itemIds || [])
    .map(id => clothes?.find(c => c.id === id))
    .filter(Boolean)
  const styleLabel = STYLES.find(s => s.id === outfit.style)?.label
  const weatherLabel = WEATHERS.find(w => w.id === outfit.weather)?.label

  async function handleWear() {
    if (items.length === 0) return
    await logWearItems(
      items.map(i => i.id),
      { style: outfit.style, weather: outfit.weather }
    )
    setWorn(true)
    setTimeout(() => setWorn(false), 2200)
  }

  async function handleExport() {
    if (items.length === 0) return
    setExporting(true)
    try {
      await exportOutfitToPng({
        items,
        score: outfit.score,
        styleLabel,
        weatherLabel,
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      className="rounded-2xl p-4 space-y-3"
      style={{ background: '#18181B', border: '1px solid #27272A' }}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-white">{styleLabel} · {weatherLabel}</p>
          <p className="text-xs text-zinc-500">{new Date(outfit.createdAt).toLocaleDateString('tr-TR')}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <div
            className="px-2.5 py-1 rounded-full text-xs font-bold"
            style={{ background: 'rgba(228,213,183,0.1)', color: '#E4D5B7' }}
          >
            %{outfit.score}
          </div>
          <button
            onClick={() => db.savedOutfits.delete(outfit.id)}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 transition-colors"
            title="Kaydı Sil"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
        {items.map(item => <ClothingMini key={item.id} item={item} />)}
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleWear}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all"
            style={
              worn
                ? { background: 'rgba(34,197,94,0.16)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }
                : { background: 'rgba(228,213,183,0.12)', color: '#E4D5B7', border: '1px solid rgba(228,213,183,0.28)' }
            }
          >
            {worn ? <Check size={14} /> : <CalendarCheck size={14} />}
            {worn ? 'Günlüğe Eklendi' : 'Bugün Giydim'}
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition-all"
            style={{ background: '#27272A', color: '#D4D4D8' }}
          >
            {exporting ? <Loader2 size={14} className="spinner" /> : <Share2 size={14} />}
            {exporting ? 'Hazırlanıyor…' : 'PNG Paylaş'}
          </button>
        </div>
      )}
    </div>
  )
}
