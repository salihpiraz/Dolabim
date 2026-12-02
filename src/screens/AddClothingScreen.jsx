import React, { useState, useRef, useCallback, useEffect } from 'react'
import { blobToStoredImage, db } from '../db/database'
import { CATEGORIES, COLORS, STYLES, WEATHERS } from '../utils/outfitEngine'
import { detectDominantColor } from '../utils/colorDetector'
import { detectClothingCategory } from '../utils/categoryDetector'
import {
  convertBlobToWebP,
  downscaleImageBlob,
  isNative,
  pickNativePhoto,
  triggerHaptic,
} from '../utils/platformBridge'
import { useBlobUrl } from '../hooks/useBlobUrl'
import { useNav } from '../context/NavContext'
import {
  Camera,
  Image as ImageIcon,
  Loader2,
  CheckCircle,
  AlertCircle,
  Sparkles,
  Shirt,
  ArrowUpFromLine,
  Wind,
  Footprints,
  Watch,
} from 'lucide-react'

const ML_TIMEOUT_MS = 15000 // 15 saniye
const OFFLINE_FALLBACK_MSG = 'Çevrimdışı/hızlı mod: Orijinal görsel ve manuel seçimle devam ediliyor'

const CATEGORY_ICONS = {
  ust:       Shirt,
  alt:       ArrowUpFromLine,
  dis_giyim: Wind,
  ayakkabi:  Footprints,
  aksesuar:  Watch,
}

export default function AddClothingScreen() {
  const { setTab } = useNav()

  // Fotoğraf durumu (useBlobUrl ile bellek sızıntısız önizleme)
  const [rawFile, setRawFile] = useState(null)
  const [processedBlob, setProcessedBlob] = useState(null)
  const previewUrl = useBlobUrl(processedBlob || rawFile)
  const [bgStatus, setBgStatus] = useState('idle') // idle | processing | done | fallback | skipped
  const [bgProgress, setBgProgress] = useState(0)
  const [mlNotice, setMlNotice] = useState('')

  // Form alanları
  const [category, setCategory] = useState('')
  const [autoDetectedCategory, setAutoDetectedCategory] = useState(null)
  const [detectingCategory, setDetectingCategory] = useState(false)
  const [color, setColor] = useState('')
  const [autoDetectedColor, setAutoDetectedColor] = useState(null)
  const [styles, setStyles] = useState([])
  const [weather, setWeather] = useState([])

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const fileInputRef = useRef(null)
  const timeoutRef = useRef(null)
  const runIdRef = useRef(0)
  const manualColorPickedRef = useRef(false)
  const manualCategoryPickedRef = useRef(false)

  useEffect(() => {
    return () => {
      clearTimeout(timeoutRef.current)
      runIdRef.current += 1
    }
  }, [])

  const runColorDetection = useCallback(async (blob, runId) => {
    try {
      const detected = await detectDominantColor(blob)
      if (runId === runIdRef.current && detected && !manualColorPickedRef.current) {
        setColor(detected.colorId)
        setAutoDetectedColor(detected)
      }
    } catch { /* sessizce devam et */ }
  }, [])

  const runCategoryDetection = useCallback(async (blob, runId) => {
    if (manualCategoryPickedRef.current) return
    setDetectingCategory(true)
    try {
      const detected = await detectClothingCategory(blob)
      if (runId !== runIdRef.current) return
      if (detected && !manualCategoryPickedRef.current) {
        setCategory(detected.categoryId)
        setAutoDetectedCategory(detected)
      }
    } catch {
      // Sessizce manuel seçime bırak
    } finally {
      if (runId === runIdRef.current) {
        setDetectingCategory(false)
      }
    }
  }, [])

  const handleFileSelect = useCallback(async (rawInputFile) => {
    if (!rawInputFile) return
    clearTimeout(timeoutRef.current)
    const runId = ++runIdRef.current

    manualColorPickedRef.current = false
    manualCategoryPickedRef.current = false
    setProcessedBlob(null)
    setAutoDetectedColor(null)
    setAutoDetectedCategory(null)
    setMlNotice('')
    setBgProgress(0)
    setError('')

    // iOS WKWebView bellek güvenliği için büyük fotoğrafları max 1024px'e küçült
    const file = await downscaleImageBlob(rawInputFile, 1024, 0.9)
    if (runId !== runIdRef.current) return
    setRawFile(file)

    // Renk tespiti tamamen yerel Canvas üzerinde çalışır (ağ gerektirmez)
    runColorDetection(file, runId)

    // Çevrimdışıysa arka plan silme ve MobileNet model indirmeyi atla
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setBgStatus('fallback')
      setDetectingCategory(false)
      setMlNotice(OFFLINE_FALLBACK_MSG)
      return
    }

    setBgStatus('processing')
    runCategoryDetection(file, runId)

    let timedOut = false
    const bgPromise = (async () => {
      const { removeBackground } = await import('@imgly/background-removal')
      return removeBackground(file, {
        progress: (key, current, total) => {
          if (runId === runIdRef.current && !timedOut && total > 0) {
            setBgProgress(Math.round((current / total) * 100))
          }
        },
        output: { format: 'image/png', quality: 0.9 },
      })
    })()

    const timeoutPromise = new Promise((_, reject) => {
      timeoutRef.current = setTimeout(() => {
        timedOut = true
        reject(new Error('Background removal timeout'))
      }, ML_TIMEOUT_MS)
    })

    try {
      const resultBlob = await Promise.race([bgPromise, timeoutPromise])
      clearTimeout(timeoutRef.current)
      if (runId !== runIdRef.current) return

      setProcessedBlob(resultBlob)
      setBgStatus('done')

      // Arka plan silindikten sonra temiz görsel üzerinden renk ve kategori tespitini yenile
      runColorDetection(resultBlob, runId)
      runCategoryDetection(resultBlob, runId)
    } catch (err) {
      clearTimeout(timeoutRef.current)
      if (runId !== runIdRef.current) return
      console.warn('BG removal skipped:', err?.message || err)
      setBgStatus('fallback')
      setMlNotice(OFFLINE_FALLBACK_MSG)
    }
  }, [runColorDetection, runCategoryDetection])

  async function triggerPhotoSelect() {
    if (isNative()) {
      try {
        const picked = await pickNativePhoto()
        if (picked) await handleFileSelect(picked)
        return
      } catch (err) {
        setError('Fotoğraf alınamadı: ' + (err?.message || 'Bilinmeyen hata'))
        return
      }
    }
    fileInputRef.current?.click()
  }

  function skipBgRemoval() {
    clearTimeout(timeoutRef.current)
    runIdRef.current += 1
    setBgStatus('skipped')
    setProcessedBlob(null)
    setDetectingCategory(false)
    setMlNotice(OFFLINE_FALLBACK_MSG)
  }

  function handleCategoryPick(catId) {
    manualCategoryPickedRef.current = true
    setCategory(catId)
    if (autoDetectedCategory && autoDetectedCategory.categoryId !== catId) {
      setAutoDetectedCategory(null)
    }
  }

  function handleColorPick(colorId) {
    manualColorPickedRef.current = true
    setColor(colorId)
    if (autoDetectedColor && autoDetectedColor.colorId !== colorId) {
      setAutoDetectedColor(null)
    }
  }

  async function handleSave() {
    if (!category) { setError('Lütfen kategori seçin.'); return }
    if (!color) { setError('Lütfen renk seçin.'); return }
    if (!rawFile && !processedBlob) { setError('Lütfen bir fotoğraf ekleyin.'); return }

    setSaving(true)
    setError('')

    try {
      const sourceBlob = processedBlob || rawFile
      // IndexedDB depolama ve iOS WebView bellek optimizasyonu için WebP (0.85) sıkıştırma
      const finalBlob = await convertBlobToWebP(sourceBlob, 0.85, 1024)
      const { imageData, imageMime } = await blobToStoredImage(finalBlob)

      await db.clothes.add({
        imageData,
        imageMime,
        category,
        color,
        styles,
        weather,
        wearCount: 0,
        lastWornAt: null,
        createdAt: new Date(),
      })

      triggerHaptic('success')

      // Formu sıfırla
      clearTimeout(timeoutRef.current)
      runIdRef.current += 1
      manualColorPickedRef.current = false
      manualCategoryPickedRef.current = false
      setRawFile(null)
      setProcessedBlob(null)
      setAutoDetectedColor(null)
      setAutoDetectedCategory(null)
      setBgStatus('idle')
      setMlNotice('')
      setCategory('')
      setColor('')
      setStyles([])
      setWeather([])
      setTab('wardrobe')
    } catch (err) {
      setError('Kaydetme hatası: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  function toggleArray(arr, setArr, val) {
    setArr(prev => prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val])
  }

  const canSave = category && color && rawFile && bgStatus !== 'processing'

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="px-4 pb-4 safe-top-header" style={{ borderBottom: '1px solid #27272A' }}>
        <h1 className="text-2xl font-bold text-white">Kıyafet Ekle</h1>
        <p className="text-sm text-zinc-500 mt-1">Dolabına yeni bir parça ekle</p>
      </div>

      <div className="px-4 py-5 space-y-6 pb-6">
        {/* Fotoğraf Alanı */}
        <section>
          <SectionLabel>Fotoğraf</SectionLabel>
          <div
            onClick={() => !rawFile && triggerPhotoSelect()}
            className="relative rounded-2xl overflow-hidden aspect-video flex flex-col items-center justify-center cursor-pointer transition-all"
            style={{
              background: rawFile ? '#09090B' : '#18181B',
              border: `2px dashed ${rawFile ? '#27272A' : '#3F3F46'}`,
            }}
          >
            {previewUrl ? (
              <>
                <img src={previewUrl} alt="Önizleme" className="w-full h-full object-contain p-2" />
                {bgStatus === 'processing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                    style={{ background: 'rgba(9,9,11,0.85)' }}>
                    <Loader2 size={32} className="spinner" style={{ color: '#E4D5B7' }} />
                    <p className="text-sm text-white font-medium">Arka plan siliniyor… {bgProgress}%</p>
                    <div className="w-40 h-1.5 rounded-full" style={{ background: '#27272A' }}>
                      <div className="h-full rounded-full transition-all" style={{ background: '#E4D5B7', width: `${bgProgress}%` }} />
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); skipBgRemoval() }}
                      className="text-xs text-zinc-400 underline mt-1"
                    >
                      Arka Planı Silmeden Devam Et
                    </button>
                  </div>
                )}
                {bgStatus === 'done' && (
                  <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium"
                    style={{ background: 'rgba(34,197,94,0.2)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }}>
                    <CheckCircle size={12} />
                    Arka plan temizlendi
                  </div>
                )}
                {(bgStatus === 'fallback' || bgStatus === 'skipped') && (
                  <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded-full text-xs"
                    style={{ background: 'rgba(234,179,8,0.15)', color: '#fbbf24', border: '1px solid rgba(234,179,8,0.3)' }}>
                    <AlertCircle size={12} />
                    Orijinal görsel
                  </div>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); triggerPhotoSelect() }}
                  className="absolute bottom-2 right-2 px-3 py-1.5 rounded-xl text-xs font-medium"
                  style={{ background: '#27272A', color: '#A1A1AA' }}
                >
                  Değiştir
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 text-zinc-500">
                <div className="flex gap-3">
                  <Camera size={28} />
                  <ImageIcon size={28} />
                </div>
                <p className="text-sm">Fotoğraf çek veya seç</p>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              handleFileSelect(file)
            }}
          />

          {mlNotice && (
            <div
              className="mt-2.5 flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
              style={{
                background: 'rgba(228,213,183,0.08)',
                color: '#E4D5B7',
                border: '1px solid rgba(228,213,183,0.2)',
              }}
            >
              <AlertCircle size={13} className="flex-shrink-0" />
              <span>{mlNotice}</span>
            </div>
          )}
        </section>

        {/* Kategori */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-zinc-300">Kategori *</p>
            {detectingCategory && !autoDetectedCategory && (
              <span className="flex items-center gap-1 text-[11px] text-zinc-500">
                <Loader2 size={11} className="spinner" />
                AI analiz ediyor…
              </span>
            )}
            {autoDetectedCategory && autoDetectedCategory.categoryId === category && (
              <span
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  background: 'rgba(228,213,183,0.14)',
                  color: '#E4D5B7',
                  border: '1px solid rgba(228,213,183,0.3)',
                }}
              >
                <Sparkles size={11} />
                AI Tahmini: {autoDetectedCategory.label}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map(cat => {
              const Icon = CATEGORY_ICONS[cat.id]
              return (
                <ChoiceChip
                  key={cat.id}
                  active={category === cat.id}
                  onClick={() => handleCategoryPick(cat.id)}
                  label={cat.label}
                  Icon={Icon}
                />
              )
            })}
          </div>
        </section>

        {/* Renk */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-zinc-300">Baskın Renk *</p>
            {autoDetectedColor && autoDetectedColor.colorId === color && (
              <span
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  background: 'rgba(228,213,183,0.14)',
                  color: '#E4D5B7',
                  border: '1px solid rgba(228,213,183,0.3)',
                }}
              >
                <Sparkles size={11} />
                Otomatik: {autoDetectedColor.label}
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-3">
            {COLORS.map(c => (
              <button
                key={c.id}
                onClick={() => handleColorPick(c.id)}
                className="flex flex-col items-center gap-1.5"
              >
                <div
                  className="w-10 h-10 rounded-full transition-all duration-200"
                  style={{
                    background: c.hex,
                    border: color === c.id ? '3px solid #E4D5B7' : '2px solid #27272A',
                    transform: color === c.id ? 'scale(1.2)' : 'scale(1)',
                    boxShadow: c.id === 'beyaz' ? 'inset 0 0 0 1px #3F3F46' : 'none',
                  }}
                />
                <span className="text-xs text-zinc-400 leading-none">{c.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Tarzlar */}
        <section>
          <SectionLabel>Tarzlar <span className="text-zinc-600 text-xs font-normal">(çoklu seçim)</span></SectionLabel>
          <div className="flex flex-wrap gap-2">
            {STYLES.map(s => (
              <ChoiceChip
                key={s.id}
                active={styles.includes(s.id)}
                onClick={() => toggleArray(styles, setStyles, s.id)}
                label={s.label}
              />
            ))}
          </div>
        </section>

        {/* Hava Durumu */}
        <section>
          <SectionLabel>Hava Durumu <span className="text-zinc-600 text-xs font-normal">(çoklu seçim)</span></SectionLabel>
          <div className="grid grid-cols-2 gap-2">
            {WEATHERS.map(w => (
              <ChoiceChip
                key={w.id}
                active={weather.includes(w.id)}
                onClick={() => toggleArray(weather, setWeather, w.id)}
                label={w.label}
                prefix={w.emoji}
              />
            ))}
          </div>
        </section>

        {/* Hata */}
        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm"
            style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>
            <AlertCircle size={14} />
            {error}
          </div>
        )}

        {/* Kaydet */}
        <button
          onClick={handleSave}
          disabled={!canSave || saving}
          className="w-full py-4 rounded-2xl font-semibold text-base transition-all duration-200"
          style={{
            background: canSave && !saving ? '#E4D5B7' : '#27272A',
            color: canSave && !saving ? '#09090B' : '#52525B',
          }}
        >
          {saving ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 size={18} className="spinner" />
              Kaydediliyor…
            </span>
          ) : 'Dolabıma Ekle'}
        </button>
      </div>
    </div>
  )
}

function SectionLabel({ children }) {
  return <p className="text-sm font-semibold text-zinc-300 mb-2">{children}</p>
}

function ChoiceChip({ active, onClick, label, prefix, Icon }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200"
      style={{
        background: active ? 'rgba(228,213,183,0.15)' : '#18181B',
        color: active ? '#E4D5B7' : '#71717A',
        border: active ? '1px solid rgba(228,213,183,0.4)' : '1px solid #27272A',
      }}
    >
      {Icon && <Icon size={14} strokeWidth={active ? 2.2 : 1.7} />}
      {prefix && <span>{prefix}</span>}
      {label}
    </button>
  )
}
