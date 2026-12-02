import { CATEGORIES } from './outfitEngine'

let modelPromise = null
let modelLoaded = false

const CATEGORY_DETECT_TIMEOUT_MS = 15000

const CATEGORY_KEYWORDS = {
  ayakkabi: [
    'running shoe', 'sneaker', 'loafer', 'boot', 'cowboy boot', 'sandal',
    'clog', 'shoe', 'moccasin', 'slipper', 'flip-flop', 'velvet',
  ],
  dis_giyim: [
    'trench coat', 'fur coat', 'coat', 'jacket', 'suit', 'blazer',
    'cardigan', 'cloak', 'poncho', 'lab coat', 'parka', 'windbreaker',
    'academic gown', 'robe', 'stole', 'vestment',
  ],
  alt: [
    'jean', 'blue jean', 'denim', 'trouser', 'pants', 'shorts',
    'swimming trunks', 'trunks', 'miniskirt', 'skirt', 'hoopskirt',
    'overskirt', 'sarong', 'pajama',
  ],
  ust: [
    'jersey', 't-shirt', 'tee shirt', 'sweatshirt', 'sweater', 'pullover',
    'polo', 'shirt', 'blouse', 'maillot', 'tank', 'bikini', 'bra',
    'kimono', 'apron', 'bulletproof vest',
  ],
  aksesuar: [
    'watch', 'digital watch', 'analog clock', 'sunglass', 'sunglasses',
    'glasses', 'belt', 'buckle', 'hat', 'cowboy hat', 'sombrero',
    'bonnet', 'cap', 'shower cap', 'mortarboard', 'backpack', 'handbag',
    'purse', 'wallet', 'tie', 'bow tie', 'necktie', 'scarf', 'glove',
    'mitten', 'umbrella', 'necklace', 'ring',
  ],
}

function mapLabelToCategory(className) {
  const lower = className.toLowerCase()
  for (const cat of ['ayakkabi', 'dis_giyim', 'alt', 'ust', 'aksesuar']) {
    const keywords = CATEGORY_KEYWORDS[cat]
    if (keywords.some(kw => lower.includes(kw))) {
      return cat
    }
  }
  return null
}

async function getModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      const tf = await import('@tensorflow/tfjs')
      await tf.ready()
      const mobilenet = await import('@tensorflow-models/mobilenet')
      const loaded = await mobilenet.load({ version: 2, alpha: 0.5 })
      modelLoaded = true
      return loaded
    })().catch((err) => {
      modelPromise = null
      modelLoaded = false
      throw err
    })
  }
  return modelPromise
}

/**
 * Bir görseldeki kıyafet kategorisini tarayıcı içi MobileNet v2 ile tahmin eder.
 * Çevrimdışı, 15 sn zaman aşımı veya WebView hatalarında sessizce null döner.
 */
export async function detectClothingCategory(blobOrFile) {
  if (!blobOrFile) return null

  if (!modelLoaded && typeof navigator !== 'undefined' && !navigator.onLine) {
    return null
  }

  const url = URL.createObjectURL(blobOrFile)
  let timerId = null
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = 224
    canvas.height = 224
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#f4f4f5'
    ctx.fillRect(0, 0, 224, 224)
    const scale = Math.min(200 / img.width, 200 / img.height)
    const dw = img.width * scale
    const dh = img.height * scale
    ctx.drawImage(img, (224 - dw) / 2, (224 - dh) / 2, dw, dh)

    const timeout = new Promise((_, reject) => {
      timerId = setTimeout(() => reject(new Error('Category detection timeout')), CATEGORY_DETECT_TIMEOUT_MS)
    })

    const predictions = await Promise.race([
      (async () => {
        const model = await getModel()
        return model.classify(canvas, 5)
      })(),
      timeout,
    ])

    for (const pred of (predictions || [])) {
      const matched = mapLabelToCategory(pred.className)
      if (matched) {
        const catObj = CATEGORIES.find(c => c.id === matched)
        return {
          categoryId: matched,
          label: catObj?.label || matched,
          confidence: Math.round(pred.probability * 100),
          rawLabel: pred.className,
        }
      }
    }

    return null
  } catch (err) {
    console.warn('Category detection skipped:', err?.message || err)
    return null
  } finally {
    clearTimeout(timerId)
    URL.revokeObjectURL(url)
  }
}
