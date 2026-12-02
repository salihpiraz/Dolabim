const WEATHER_CACHE_KEY = 'dolabim_weather_cache_v1'
const LOCATION_PREF_KEY = 'dolabim_location_pref_v1'
const CACHE_TTL_MS = 30 * 60 * 1000 // 30 dakika

export const PRESET_CITIES = [
  { name: 'İstanbul', lat: 41.0082, lon: 28.9784 },
  { name: 'Ankara',   lat: 39.9334, lon: 32.8597 },
  { name: 'İzmir',    lat: 38.4237, lon: 27.1428 },
  { name: 'Antalya',  lat: 36.8969, lon: 30.7133 },
  { name: 'Bursa',    lat: 40.1885, lon: 29.0610 },
]

export function mapWmoToCondition(code, temp) {
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) {
    return {
      profile: 'yagmurlu',
      description: code >= 95 ? 'Fırtınalı' : code >= 80 ? 'Sağanak Yağışlı' : 'Yağmurlu',
    }
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { profile: 'soguk', description: 'Karlı' }
  }

  let description = 'Açık'
  if (code === 1 || code === 2) description = 'Az Bulutlu'
  else if (code === 3) description = 'Bulutlu'
  else if (code === 45 || code === 48) description = 'Sisli'

  if (temp < 13) return { profile: 'soguk', description }
  if (temp < 23) return { profile: 'ilik', description }
  return { profile: 'sicak', description }
}

export function getSavedLocation() {
  try {
    const raw = localStorage.getItem(LOCATION_PREF_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return PRESET_CITIES[0] // Varsayılan: İstanbul
}

export function saveLocation(loc) {
  try {
    localStorage.setItem(LOCATION_PREF_KEY, JSON.stringify(loc))
  } catch { /* ignore */ }
}

export function getCachedWeather() {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
      return parsed
    }
  } catch { /* ignore */ }
  return null
}

/**
 * Open-Meteo üzerinden canlı hava durumu çeker (API key gerektirmez).
 */
export async function fetchLiveWeather(location = getSavedLocation(), { force = false } = {}) {
  if (!force) {
    const cached = getCachedWeather()
    if (
      cached &&
      Math.abs(cached.lat - location.lat) < 0.05 &&
      Math.abs(cached.lon - location.lon) < 0.05
    ) {
      return cached
    }
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`

  const res = await fetch(url, { mode: 'cors' })
  if (!res.ok) throw new Error('Hava durumu alınamadı')
  const data = await res.json()

  const current = data.current
  const temp = Math.round(current.temperature_2m)
  const feelsLike = Math.round(current.apparent_temperature)
  const weatherCode = current.weather_code
  const windSpeed = Math.round(current.wind_speed_10m)
  const { profile, description } = mapWmoToCondition(weatherCode, temp)

  const payload = {
    city: location.name,
    lat: location.lat,
    lon: location.lon,
    temp,
    feelsLike,
    windSpeed,
    weatherCode,
    profile,
    description,
    fetchedAt: Date.now(),
  }

  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(payload))
  } catch { /* ignore */ }

  return payload
}

/**
 * Open-Meteo Geocoding ile şehir arama
 */
export async function searchCity(query) {
  if (!query || query.trim().length < 2) return []
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=5&language=tr&format=json`
  const res = await fetch(url, { mode: 'cors' })
  if (!res.ok) return []
  const data = await res.json()
  return (data.results || []).map(r => ({
    name: r.admin1 && r.admin1 !== r.name ? `${r.name}, ${r.admin1}` : r.name,
    lat: r.latitude,
    lon: r.longitude,
  }))
}

/**
 * Tarayıcı GPS konumu ile enlem/boylam alır.
 */
export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Tarayıcı konum desteklemiyor'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          name: 'Mevcut Konum',
          lat: Number(pos.coords.latitude.toFixed(4)),
          lon: Number(pos.coords.longitude.toFixed(4)),
        })
      },
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    )
  })
}
