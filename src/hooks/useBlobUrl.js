import { useEffect, useState } from 'react'

/**
 * Verilen Blob için bellek-güvenli ObjectURL üretir ve unmount / değişim sırasında
 * otomatik olarak URL.revokeObjectURL ile temizler.
 */
export function useBlobUrl(blob) {
  const [url, setUrl] = useState(null)

  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }

    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)

    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [blob])

  return url
}
