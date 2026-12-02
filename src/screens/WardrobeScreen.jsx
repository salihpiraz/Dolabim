import React, { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { buildPrefMapFromRows, db } from '../db/database'
import { CATEGORIES } from '../utils/outfitEngine'
import ClothingCard, { ClothingDetailModal } from '../components/ClothingCard'
import WardrobeAnalytics from '../components/WardrobeAnalytics'
import WearLogView from '../components/WearLogView'
import WeatherBanner from '../components/WeatherBanner'
import DailyOutfitWidget from '../components/DailyOutfitWidget'
import SettingsModal from '../components/SettingsModal'
import Modal from '../components/Modal'
import { useLiveWeather } from '../hooks/useLiveWeather'
import { useNav } from '../context/NavContext'
import {
  Shirt,
  ArrowUpFromLine,
  Footprints,
  Watch,
  Wind,
  Camera,
  Eraser,
  Sparkles,
  TrendingUp,
  Heart,
  ChevronRight,
  PieChart,
  CalendarDays,
  LayoutGrid,
  Settings,
} from 'lucide-react'

// Kategori başına lucide ikonları
const CATEGORY_ICONS = {
  ust:       Shirt,
  alt:       ArrowUpFromLine,
  dis_giyim: Wind,
  ayakkabi:  Footprints,
  aksesuar:  Watch,
}

const SUB_TABS = [
  { id: 'items',     label: 'Parçalar', Icon: LayoutGrid },
  { id: 'analytics', label: 'Analiz',   Icon: PieChart },
  { id: 'journal',   label: 'Günlük',   Icon: CalendarDays },
]

export default function WardrobeScreen() {
  const { setTab } = useNav()
  const [subTab, setSubTab]                 = useState('items')
  const [activeCategory, setActiveCategory] = useState('all')
  const [selectedItem, setSelectedItem]     = useState(null)
  const [settingsOpen, setSettingsOpen]     = useState(false)

  const allClothes = useLiveQuery(
    () => db.clothes.orderBy('createdAt').reverse().toArray(),
    []
  )

  const clothes = useLiveQuery(
    () => activeCategory === 'all'
      ? db.clothes.orderBy('createdAt').reverse().toArray()
      : db.clothes.where('category').equals(activeCategory).reverse().sortBy('createdAt'),
    [activeCategory]
  )

  const totalCount = useLiveQuery(() => db.clothes.count(), [])
  const favCount   = useLiveQuery(() => db.savedOutfits.count(), [])
  const wearLogs   = useLiveQuery(() => db.wearLogs.orderBy('createdAt').reverse().limit(20).toArray(), [])
  const prefRows   = useLiveQuery(() => db.preferences.toArray(), [])
  const prefMap    = useMemo(() => buildPrefMapFromRows(prefRows || []), [prefRows])
  const { weather, loading: weatherLoading, error: weatherError, refresh: refreshWeather, selectCity, useGpsLocation } = useLiveWeather()

  const allCategories = [
    { id: 'all', label: 'Tümü', Icon: null },
    ...CATEGORIES.map(c => ({ ...c, Icon: CATEGORY_ICONS[c.id] })),
  ]

  return (
    <div className="flex flex-col h-full">

      {/* ── Üst Alan + Işıma ── */}
      <div
        className="relative px-4 pb-3 overflow-hidden flex-shrink-0 safe-top-header"
        style={{ borderBottom: '1px solid #27272A' }}
      >
        {/* Radyal altın parlaması */}
        <div
          className="pointer-events-none absolute -top-10 left-1/2 glow-pulse"
          style={{
            transform: 'translateX(-50%)',
            width: 320,
            height: 180,
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(228,213,183,0.09) 0%, transparent 70%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold text-white tracking-tight">Dolabım</h1>
          <div className="flex items-center gap-1.5">
            <WeatherBanner
              weather={weather}
              loading={weatherLoading}
              error={weatherError}
              onSelectCity={selectCity}
              onUseGps={useGpsLocation}
              onRefresh={() => refreshWeather(undefined, true)}
            />
            <button
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-full transition-colors"
              style={{ background: '#18181B', border: '1px solid #27272A', color: '#A1A1AA' }}
              title="Ayarlar ve Yedekleme"
            >
              <Settings size={15} />
            </button>
          </div>
        </div>

        {/* İstatistik Kartı */}
        <StatCard
          totalCount={totalCount}
          favCount={favCount}
          onCombine={() => setTab('outfit')}
          clothesReady={(totalCount ?? 0) > 0}
        />

        {/* Alt Sekmeler: Parçalar | Analiz | Günlük */}
        <div
          className="grid grid-cols-3 gap-1 mt-3 p-1 rounded-xl"
          style={{ background: '#18181B', border: '1px solid #27272A' }}
        >
          {SUB_TABS.map(({ id, label, Icon }) => {
            const active = subTab === id
            return (
              <button
                key={id}
                onClick={() => setSubTab(id)}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all duration-200"
                style={{
                  background: active ? '#E4D5B7' : 'transparent',
                  color: active ? '#09090B' : '#71717A',
                }}
              >
                <Icon size={13} strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Kategori Filtresi (Sadece Parçalar sekmesinde) ── */}
      {subTab === 'items' && (
        <div className="px-4 py-3 overflow-x-auto flex-shrink-0 scrollbar-none">
          <div className="flex gap-2 w-max">
            {allCategories.map(({ id, label, Icon }) => {
              const active = activeCategory === id
              return (
                <button
                  key={id}
                  onClick={() => setActiveCategory(id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-200"
                  style={{
                    background: active ? '#E4D5B7' : '#18181B',
                    color:      active ? '#09090B' : '#71717A',
                    border:     active ? 'none' : '1px solid #27272A',
                    boxShadow:  active ? '0 4px 12px rgba(228,213,183,0.2)' : 'none',
                  }}
                >
                  {Icon
                    ? <Icon size={14} strokeWidth={active ? 2.5 : 1.8} />
                    : <span style={{ fontSize: 13 }}>✦</span>
                  }
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ── İçerik Alanı ── */}
      <div className={`flex-1 overflow-y-auto px-4 pb-4 ${subTab !== 'items' ? 'pt-4' : ''}`}>
        {subTab === 'items' && (
          !clothes ? (
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-square rounded-2xl animate-pulse" style={{ background: '#18181B' }} />
              ))}
            </div>
          ) : clothes.length === 0 && activeCategory === 'all' ? (
            <EmptyState onAdd={() => setTab('add')} />
          ) : clothes.length === 0 ? (
            <div className="text-center py-14 text-zinc-600 text-sm">Bu kategoride kıyafet yok.</div>
          ) : (
            <div className="space-y-4">
              {activeCategory === 'all' && (
                <DailyOutfitWidget
                  clothes={allClothes}
                  wearLogs={wearLogs}
                  weather={weather}
                  prefMap={prefMap}
                  onSelectItem={setSelectedItem}
                />
              )}
              <div className="grid grid-cols-2 gap-3">
                {clothes.map(item => (
                  <ClothingCard key={item.id} item={item} onClick={() => setSelectedItem(item)} />
                ))}
              </div>
            </div>
          )
        )}

        {subTab === 'analytics' && (
          <WardrobeAnalytics clothes={allClothes} onSelectItem={setSelectedItem} />
        )}

        {subTab === 'journal' && (
          <WearLogView clothes={allClothes} onSelectItem={setSelectedItem} />
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (() => {
        const activeSelectedItem = allClothes?.find(c => c.id === selectedItem.id) || selectedItem
        return (
          <Modal onClose={() => setSelectedItem(null)}>
            <ClothingDetailModal item={activeSelectedItem} onClose={() => setSelectedItem(null)} />
          </Modal>
        )
      })()}

      {/* Ayarlar & Yedekleme Modalı */}
      {settingsOpen && (
        <SettingsModal onClose={() => setSettingsOpen(false)} weather={weather} />
      )}
    </div>
  )
}

/* ── İstatistik Kartı ── */
function StatCard({ totalCount, favCount, onCombine, clothesReady }) {
  return (
    <div
      className="relative mt-4 rounded-2xl p-4 overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #18181B 0%, #1C1A18 100%)',
        border: '1px solid #2E2C2A',
        boxShadow: '0 2px 20px rgba(0,0,0,0.3)',
      }}
    >
      {/* Soft accent glow */}
      <div
        className="pointer-events-none absolute -right-8 -top-8"
        style={{
          width: 120, height: 120, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(228,213,183,0.07) 0%, transparent 70%)',
        }}
      />

      <div className="flex items-center justify-between gap-3">
        {/* Sol: Sayılar */}
        <div className="flex gap-5">
          <div>
            <p className="text-xs text-zinc-500 mb-0.5">Toplam Parça</p>
            <p className="text-2xl font-bold text-white leading-none">{totalCount ?? '—'}</p>
          </div>
          <div
            className="w-px self-stretch"
            style={{ background: '#27272A' }}
          />
          <div>
            <p className="text-xs text-zinc-500 mb-0.5">Favori Kombin</p>
            <div className="flex items-center gap-1">
              <Heart size={13} style={{ color: '#f87171' }} fill="#f87171" />
              <p className="text-2xl font-bold text-white leading-none">{favCount ?? '—'}</p>
            </div>
          </div>
        </div>

        {/* Sağ: Kombinle butonu */}
        <button
          onClick={onCombine}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 flex-shrink-0"
          style={{
            background: clothesReady
              ? 'linear-gradient(135deg,#E4D5B7,#C8B99A)'
              : '#27272A',
            color: clothesReady ? '#09090B' : '#52525B',
            boxShadow: clothesReady ? '0 4px 14px rgba(228,213,183,0.25)' : 'none',
          }}
        >
          <Sparkles size={15} strokeWidth={2} />
          Kombinle
          <ChevronRight size={13} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  )
}

/* ── Boş Durum ── */
function EmptyState({ onAdd }) {
  const steps = [
    { Icon: Camera,   text: 'Fotoğraf Çek' },
    { Icon: Eraser,   text: 'Arka Planı Sil' },
    { Icon: Sparkles, text: 'Kombinle' },
  ]

  return (
    <div className="pt-8 pb-4">
      <div
        className="rounded-3xl p-6 relative overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #18181B 0%, #1C1A18 100%)',
          border: '1px solid #2E2C2A',
          boxShadow: '0 4px 32px rgba(0,0,0,0.3)',
        }}
      >
        <div
          className="pointer-events-none absolute -top-12 -right-12 glow-pulse"
          style={{
            width: 180, height: 180, borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(228,213,183,0.07) 0%, transparent 65%)',
          }}
        />

        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5 mx-auto"
          style={{
            background: 'linear-gradient(135deg,#2A2724,#1E1C1A)',
            border: '1px solid #3F3F46',
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          }}
        >
          <Shirt size={28} style={{ color: '#E4D5B7' }} strokeWidth={1.5} />
        </div>

        <h3 className="text-xl font-bold text-white text-center mb-1">
          Dolabını Dijitalleştir
        </h3>
        <p className="text-sm text-zinc-500 text-center mb-6 leading-relaxed">
          Kıyafetlerini ekle, akıllı kombinler keşfet.
        </p>

        <div className="flex items-center justify-center gap-2 mb-6">
          {steps.map(({ Icon, text }, i) => (
            <React.Fragment key={text}>
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: '#27272A', border: '1px solid #3F3F46' }}
                >
                  <Icon size={18} style={{ color: '#E4D5B7' }} strokeWidth={1.5} />
                </div>
                <span className="text-xs text-zinc-500 text-center leading-tight">{text}</span>
              </div>
              {i < steps.length - 1 && (
                <div className="mb-5 flex-shrink-0">
                  <ChevronRight size={16} style={{ color: '#3F3F46' }} />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        <button
          onClick={onAdd}
          className="w-full py-4 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200"
          style={{
            background: 'linear-gradient(135deg,#E4D5B7,#C8B99A)',
            color: '#09090B',
            boxShadow: '0 6px 20px rgba(228,213,183,0.25)',
          }}
        >
          <TrendingUp size={17} strokeWidth={2} />
          İlk Kıyafetini Ekle
        </button>
      </div>
    </div>
  )
}
