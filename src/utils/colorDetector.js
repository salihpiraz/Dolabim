import { COLORS } from './outfitEngine'

// Gerçekçi kumaş/kıyafet referans RGB noktaları (her renk için birden fazla ton kapsanabilir)
const COLOR_REFS = [
  { id: 'siyah',      rgb: [20, 20, 22] },
  { id: 'antrasit',   rgb: [58, 62, 70] },
  { id: 'gri',        rgb: [130, 134, 140] },
  { id: 'beyaz',      rgb: [242, 242, 244] },
  { id: 'krem',       rgb: [236, 226, 208] },
  { id: 'bej',        rgb: [204, 178, 145] },
  { id: 'kahverengi', rgb: [110, 62, 34] },
  { id: 'haki',       rgb: [104, 114, 72] },
  { id: 'lacivert',   rgb: [28, 48, 86] },
  { id: 'mavi',       rgb: [46, 102, 198] },
  { id: 'yesil',      rgb: [34, 110, 62] },
  { id: 'bordo',      rgb: [122, 28, 38] },
]

function rgbToLab(r, g, b) {
  let sr = r / 255
  let sg = g / 255
  let sb = b / 255

  sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92
  sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92
  sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92

  const x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047
  const y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.0
  const z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883

  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

const REF_LABS = COLOR_REFS.map(ref => ({
  id: ref.id,
  lab: rgbToLab(...ref.rgb),
}))

function labDistance(lab1, lab2) {
  const dl = lab1[0] - lab2[0]
  const da = lab1[1] - lab2[1]
  const db = lab1[2] - lab2[2]
  return Math.sqrt(dl * dl + da * da + db * db)
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s, l]
}

function matchPixelToColorId(r, g, b) {
  const [h, s, l] = rgbToHsl(r, g, b)

  // Canlı mor/turuncu/sarı/pembe gibi palet dışı renkler -> 'diger'
  if (s > 0.45 && l > 0.25 && l < 0.78) {
    if ((h >= 35 && h <= 70) || (h >= 255 && h <= 330)) {
      return 'diger'
    }
  }

  const lab = rgbToLab(r, g, b)
  let bestId = 'siyah'
  let bestDist = Infinity

  for (const ref of REF_LABS) {
    const d = labDistance(lab, ref.lab)
    if (d < bestDist) {
      bestDist = d
      bestId = ref.id
    }
  }

  return bestId
}

/**
 * Bir görsel Blob/File içindeki baskın kıyafet rengini tarayıcı içi Canvas ile algılar.
 * Arka planı temizlenmiş (şeffaf) pikselleri otomatik olarak yok sayar.
 */
export async function detectDominantColor(blobOrFile) {
  if (!blobOrFile) return null

  const url = URL.createObjectURL(blobOrFile)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })

    const maxSize = 80
    const scale = Math.min(maxSize / img.width, maxSize / img.height, 1)
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, width, height)

    const { data } = ctx.getImageData(0, 0, width, height)

    // Şeffaf piksel oranını kontrol et
    let opaqueCount = 0
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] >= 128) opaqueCount++
    }
    const hasTransparency = opaqueCount < (width * height) * 0.92

    const votes = {}
    let totalWeight = 0

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4
        const a = data[idx + 3]
        if (a < 128) continue

        // Şeffaflık yoksa merkezdeki piksellere daha yüksek ağırlık ver (arka plan etkisini azalt)
        let weight = 1
        if (!hasTransparency) {
          const inCenterX = x >= width * 0.2 && x <= width * 0.8
          const inCenterY = y >= height * 0.15 && y <= height * 0.85
          weight = inCenterX && inCenterY ? 3 : 0.4
        }

        const colorId = matchPixelToColorId(data[idx], data[idx + 1], data[idx + 2])
        votes[colorId] = (votes[colorId] || 0) + weight
        totalWeight += weight
      }
    }

    if (totalWeight === 0) return null

    let winnerId = null
    let maxVote = -1
    for (const [id, score] of Object.entries(votes)) {
      if (score > maxVote) {
        maxVote = score
        winnerId = id
      }
    }

    const colorObj = COLORS.find(c => c.id === winnerId)
    return colorObj
      ? {
          colorId: colorObj.id,
          label: colorObj.label,
          confidence: Math.round((maxVote / totalWeight) * 100),
        }
      : null
  } catch (err) {
    console.warn('Color detection error:', err)
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}
