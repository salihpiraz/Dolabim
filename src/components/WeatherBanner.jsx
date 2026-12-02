import React, { useState } from 'react'
import { MapPin, RefreshCw, Search, Navigation, CloudRain, Sun, Snowflake, CloudSun } from 'lucide-react'
import { PRESET_CITIES, searchCity } from '../utils/weatherService'
import { WEATHERS } from '../utils/outfitEngine'
import Modal from './Modal'

const PROFILE_ICON = {
  sicak: Sun,
  ilik: CloudSun,
  soguk: Snowflake,
  yagmurlu: CloudRain,
}

export default function WeatherBanner({ weather, loading, error, onSelectCity, onUseGps, onRefresh }) {
  const [modalOpen, setModalOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [localError, setLocalError] = useState('')

  const profileObj = WEATHERS.find(w => w.id === weather?.profile)
  const WeatherIcon = PROFILE_ICON[weather?.profile] || CloudSun

  async function handleSearch(e) {
    e.preventDefault()
    if (query.trim().length < 2) return
    setSearching(true)
    setLocalError('')
    try {
      const list = await searchCity(query)
      setResults(list)
      if (list.length === 0) setLocalError('Eşleşen şehir bulunamadı.')
    } catch {
      setLocalError('Şehir araması yapılamadı. İnternet bağlantını kontrol et.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setModalOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs transition-all"
        style={{
          background: '#18181B',
          border: '1px solid #27272A',
          color: '#E4D5B7',
        }}
      >
        <WeatherIcon size={13} />
        {weather ? (
          <>
            <span className="font-semibold text-white">{weather.temp}°C</span>
            <span className="text-zinc-400 truncate max-w-[110px]">{weather.city}</span>
            {profileObj && (
              <span className="text-[11px] px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(228,213,183,0.12)' }}>
                {profileObj.label}
              </span>
            )}
          </>
        ) : (
          <span className="text-zinc-400">{loading ? 'Hava alınıyor…' : 'Konum seç'}</span>
        )}
      </button>

      {modalOpen && (
        <Modal onClose={() => setModalOpen(false)} title="Hava Durumu Konumu">
          <div className="p-4 space-y-4">
            {/* Canlı durum özeti */}
            {weather && (
              <div
                className="flex items-center justify-between p-3.5 rounded-2xl"
                style={{ background: '#09090B', border: '1px solid #27272A' }}
              >
                <div>
                  <p className="text-xs text-zinc-400">{weather.city}</p>
                  <p className="text-lg font-bold text-white">
                    {weather.temp}°C · {weather.description}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Hissedilen {weather.feelsLike}°C · Rüzgar {weather.windSpeed} km/s
                  </p>
                </div>
                <button
                  onClick={onRefresh}
                  className="p-2.5 rounded-xl"
                  style={{ background: '#18181B', border: '1px solid #27272A', color: '#E4D5B7' }}
                  title="Yenile"
                >
                  <RefreshCw size={16} className={loading ? 'spinner' : ''} />
                </button>
              </div>
            )}

            {/* GPS Konum */}
            <button
              onClick={async () => {
                setLocalError('')
                const res = await onUseGps()
                if (res) setModalOpen(false)
              }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: 'linear-gradient(135deg,#E4D5B7,#C8B99A)',
                color: '#09090B',
              }}
            >
              <Navigation size={15} />
              Mevcut Konumumu Kullan (GPS)
            </button>

            {(localError || error) && (
              <p className="text-xs text-red-400 px-1">{localError || error}</p>
            )}

            {/* Şehir Ara */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div
                className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl"
                style={{ background: '#09090B', border: '1px solid #27272A' }}
              >
                <Search size={15} className="text-zinc-500" />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Şehir ara (ör. Trabzon)…"
                  className="bg-transparent text-sm text-white outline-none w-full placeholder:text-zinc-600"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold"
                style={{ background: '#27272A', color: '#FAFAFA' }}
              >
                {searching ? '…' : 'Ara'}
              </button>
            </form>

            {results.length > 0 && (
              <div className="space-y-1.5">
                {results.map((r, i) => (
                  <button
                    key={i}
                    onClick={async () => {
                      await onSelectCity(r)
                      setModalOpen(false)
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-sm text-zinc-200 hover:bg-zinc-800"
                    style={{ background: '#09090B', border: '1px solid #27272A' }}
                  >
                    <MapPin size={14} style={{ color: '#E4D5B7' }} />
                    {r.name}
                  </button>
                ))}
              </div>
            )}

            {/* Hızlı şehirler */}
            <div>
              <p className="text-xs text-zinc-500 mb-2">Popüler Şehirler</p>
              <div className="flex flex-wrap gap-2">
                {PRESET_CITIES.map(city => (
                  <button
                    key={city.name}
                    onClick={async () => {
                      await onSelectCity(city)
                      setModalOpen(false)
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium"
                    style={{
                      background: weather?.city === city.name ? 'rgba(228,213,183,0.16)' : '#09090B',
                      color: weather?.city === city.name ? '#E4D5B7' : '#A1A1AA',
                      border: weather?.city === city.name ? '1px solid rgba(228,213,183,0.4)' : '1px solid #27272A',
                    }}
                  >
                    {city.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
