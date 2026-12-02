import { useEffect, useRef, useState } from 'react'
import { isNativeIos } from '../utils/platformBridge'

const dataUrlCache = new WeakMap()

function isIosEnvironment() {
  if (isNativeIos()) return true
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /iP(ad|hone|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function resolveMedia(source) {
  if (!source) return { mediaKey: null, mime: 'image/png', itemId: null }
  if (source instanceof Blob) {
    return {
      mediaKey: source.size > 0 ? source : null,
      mime: source.type || 'image/png',
      itemId: null,
    }
  }
  if (source.imageData) {
    const len = source.imageData.byteLength ?? source.imageData.length ?? 0
    return {
      mediaKey: len > 0 ? source.imageData : null,
      mime: source.imageMime || 'image/png',
      itemId: source.id ?? null,
    }
  }
  if (source.imageBlob && source.imageBlob.size > 0) {
    return {
      mediaKey: source.imageBlob,
      mime: source.imageBlob.type || 'image/png',
      itemId: source.id ?? null,
    }
  }
  return { mediaKey: null, mime: 'image/png', itemId: source.id ?? null }
}

/**
 * Verilen Blob veya kıyafet kaydı için iOS WKWebView uyumlu görsel URL'si üretir.
 * iOS'ta blob: URL kırılmalarını önlemek için DataURL + WeakMap önbelleği kullanır;
 * diğer platformlarda bellek-güvenli ObjectURL üretip unmount sırasında temizler.
 */
export function useBlobUrl(source) {
  const { mediaKey, mime, itemId } = resolveMedia(source)
  const [url, setUrl] = useState(() => (mediaKey ? dataUrlCache.get(mediaKey) || null : null))
  const prevItemIdRef = useRef(itemId)

  useEffect(() => {
    const sameItem = itemId !== null && itemId === prevItemIdRef.current
    prevItemIdRef.current = itemId

    if (!mediaKey) {
      setUrl(null)
      return
    }

    if (isIosEnvironment()) {
      const cached = dataUrlCache.get(mediaKey)
      if (cached) {
        setUrl(cached)
        return
      }
      if (!sameItem) setUrl(null)

      let cancelled = false
      const blob = mediaKey instanceof Blob ? mediaKey : new Blob([mediaKey], { type: mime })
      const reader = new FileReader()
      reader.onloadend = () => {
        if (cancelled) return
        const result = typeof reader.result === 'string' ? reader.result : null
        if (result) {
          dataUrlCache.set(mediaKey, result)
        }
        setUrl(result)
      }
      reader.onerror = () => {
        if (!cancelled) setUrl(null)
      }
      reader.readAsDataURL(blob)

      return () => {
        cancelled = true
      }
    }

    const blob = mediaKey instanceof Blob ? mediaKey : new Blob([mediaKey], { type: mime })
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)

    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [mediaKey, mime, itemId])

  return url
}
