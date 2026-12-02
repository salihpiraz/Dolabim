import { Capacitor } from '@capacitor/core'

export function isNative() {
  return Capacitor.isNativePlatform()
}

export function isNativeIos() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
}

/**
 * Native (iOS/Android) açılışında StatusBar ve SplashScreen ayarlarını uygular.
 */
export async function initNativeUI() {
  if (!isNative()) return
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar')
    await StatusBar.setStyle({ style: Style.Dark })
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#09090B' })
    }
  } catch { /* ignore */ }

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen')
    await SplashScreen.hide()
  } catch { /* ignore */ }
}

/**
 * Dokunsal geri bildirim (yalnızca native cihazlarda)
 */
export async function triggerHaptic(type = 'light') {
  if (!isNative()) return
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics')
    if (type === 'success') {
      await Haptics.notification({ type: NotificationType.Success })
    } else if (type === 'medium') {
      await Haptics.impact({ style: ImpactStyle.Medium })
    } else {
      await Haptics.impact({ style: ImpactStyle.Light })
    }
  } catch { /* ignore */ }
}

/**
 * iPhone 12-48MP fotoğraflarında iOS WKWebView bellek taşmasını önlemek için
 * görseli maxDim piksel boyutuna küçültür.
 */
export async function downscaleImageBlob(blobOrFile, maxDim = 1024, quality = 0.9) {
  if (!blobOrFile) return null
  const url = URL.createObjectURL(blobOrFile)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })

    const { width, height } = img
    if (width <= maxDim && height <= maxDim && blobOrFile.size < 1.5 * 1024 * 1024) {
      return blobOrFile
    }

    const scale = Math.min(maxDim / width, maxDim / height, 1)
    const targetW = Math.max(1, Math.round(width * scale))
    const targetH = Math.max(1, Math.round(height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const isAlphaFormat = blobOrFile.type === 'image/png' || blobOrFile.type === 'image/webp'
    const outMime = isAlphaFormat ? 'image/png' : 'image/jpeg'
    const outBlob = await new Promise((resolve) =>
      canvas.toBlob(resolve, outMime, quality)
    )
    return outBlob || blobOrFile
  } catch {
    return blobOrFile
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Görseli Canvas üzerinden şeffaflığı koruyarak image/webp (0.85) formatına sıkıştırır;
 * tarayıcı WebP encode desteklemiyorsa image/png fallback uygular.
 */
export async function convertBlobToWebP(blobOrFile, quality = 0.85, maxDim = 1024) {
  if (!blobOrFile) return null
  const url = URL.createObjectURL(blobOrFile)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })

    const scale = Math.min(maxDim / img.width, maxDim / img.height, 1)
    const targetW = Math.max(1, Math.round(img.width * scale))
    const targetH = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, targetW, targetH)
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const webpBlob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality)
    )
    if (webpBlob && webpBlob.type === 'image/webp') {
      return webpBlob
    }

    const isOpaqueJpeg = blobOrFile.type === 'image/jpeg' || blobOrFile.type === 'image/jpg'
    if (isOpaqueJpeg) {
      const jpegBlob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      )
      return jpegBlob || blobOrFile
    }

    if (webpBlob && webpBlob.type === 'image/png') {
      return webpBlob
    }

    const pngBlob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    )
    return pngBlob || blobOrFile
  } catch {
    return blobOrFile
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Native iOS/Android kamera veya fotoğraf galerisi seçici (@capacitor/camera).
 * Kullanıcı iptal ederse null döner.
 */
export async function pickNativePhoto() {
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
  try {
    const photo = await Camera.getPhoto({
      quality: 85,
      width: 1024,
      height: 1024,
      correctOrientation: true,
      resultType: CameraResultType.Uri,
      source: CameraSource.Prompt,
      promptLabelHeader: 'Fotoğraf Seç',
      promptLabelPhoto: 'Galeriden Seç',
      promptLabelPicture: 'Kamera ile Çek',
      promptLabelCancel: 'İptal',
    })

    if (!photo?.webPath) return null
    const res = await fetch(photo.webPath)
    const blob = await res.blob()
    return new File([blob], `photo.${photo.format || 'jpg'}`, {
      type: blob.type || `image/${photo.format || 'jpeg'}`,
    })
  } catch (err) {
    if (err?.message?.toLowerCase().includes('cancel')) {
      return null
    }
    throw err
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = String(reader.result || '')
      const idx = result.indexOf(',')
      resolve(idx >= 0 ? result.slice(idx + 1) : result)
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

/**
 * PNG veya ZIP dosyasını iOS native Share Sheet veya web indirme/paylaşım ile dışa aktarır.
 */
export async function saveOrShareBlob({ blob, fileName, mimeType, title, text }) {
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const base64Data = await blobToBase64(blob)
    const written = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    })
    try {
      await Share.share({
        title,
        text,
        files: [written.uri],
        dialogTitle: title,
      })
      return 'shared'
    } catch (err) {
      if (err?.name === 'AbortError' || err?.message?.toLowerCase().includes('cancel')) {
        return 'cancelled'
      }
      throw err
    }
  }

  // Web / PWA: navigator.share destekleniyorsa kullan
  if (typeof navigator !== 'undefined' && navigator.canShare) {
    const file = new File([blob], fileName, { type: mimeType })
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title, text })
        return 'shared'
      } catch (err) {
        if (err.name === 'AbortError') return 'cancelled'
      }
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
