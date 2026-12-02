import { useState, useEffect, useCallback } from 'react'
import {
  fetchLiveWeather,
  getBrowserLocation,
  getCachedWeather,
  getSavedLocation,
  saveLocation,
} from '../utils/weatherService'

export function useLiveWeather() {
  const [weather, setWeather] = useState(() => getCachedWeather())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refresh = useCallback(async (loc = getSavedLocation(), force = false) => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchLiveWeather(loc, { force })
      setWeather(data)
      return data
    } catch (err) {
      setError('Hava durumu alınamadı')
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh(getSavedLocation(), false)
  }, [refresh])

  const selectCity = useCallback(async (cityObj) => {
    saveLocation(cityObj)
    return refresh(cityObj, true)
  }, [refresh])

  const useGpsLocation = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const loc = await getBrowserLocation()
      saveLocation(loc)
      const data = await fetchLiveWeather(loc, { force: true })
      setWeather(data)
      return data
    } catch {
      setError('Konum izni alınamadı')
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  return { weather, loading, error, refresh, selectCity, useGpsLocation }
}
