import {
  CATEGORIES,
  COLORS,
  STYLES,
  WEATHERS,
  generateOutfits,
} from './outfitEngine'
import { formatLastWorn } from '../db/database'

const VERSATILE_COLORS = [
  'siyah',
  'beyaz',
  'lacivert',
  'bej',
  'krem',
  'antrasit',
  'kahverengi',
  'haki',
]

// ─── Bugünün Kombini ──────────────────────────────────────────────────────────

/**
 * Kullanıcının dolap ve giyim geçmişine göre günün tarzını belirler,
 * canlı hava durumu ile en iyi taze kombini önerir.
 */
export function getDailyOutfit(clothes, weatherProfile = 'ilik', wearLogs = [], variantIndex = 0, prefMap = null) {
  if (!clothes || clothes.length === 0) {
    return { error: ['Üst', 'Alt', 'Ayakkabı'] }
  }

  // En sık kullanılan veya dolapta baskın olan tarzı bul (+ öğrenilmiş tercihler)
  const styleFreq = {}
  for (const log of (wearLogs || []).slice(0, 15)) {
    if (log.style) styleFreq[log.style] = (styleFreq[log.style] || 0) + 2
  }
  for (const item of clothes) {
    for (const s of (item.styles || [])) {
      styleFreq[s] = (styleFreq[s] || 0) + 1
    }
  }
  if (prefMap?.styles) {
    for (const [st, score] of Object.entries(prefMap.styles)) {
      styleFreq[st] = (styleFreq[st] || 0) + score * 0.5
    }
  }

  let preferredStyle = 'smart_casual'
  let maxFreq = 0
  for (const [st, count] of Object.entries(styleFreq)) {
    if (count > maxFreq) {
      maxFreq = count
      preferredStyle = st
    }
  }

  // Tüm geçerli kombinleri üretmek için motoru çağır, ardından tazelik bonusu uygula
  const byCategory = {}
  for (const c of clothes) {
    if (!byCategory[c.category]) byCategory[c.category] = []
    byCategory[c.category].push(c)
  }

  const missing = []
  if (!(byCategory.ust || []).length) missing.push('Üst')
  if (!(byCategory.alt || []).length) missing.push('Alt')
  if (!(byCategory.ayakkabi || []).length) missing.push('Ayakkabı')
  if (missing.length > 0) {
    return { error: missing, preferredStyle }
  }

  // generateOutfits top 3 döndürür; varyasyon için tarz alternatifleriyle havuzu genişlet
  const candidateStyles = [
    preferredStyle,
    ...STYLES.map(s => s.id).filter(id => id !== preferredStyle),
  ].slice(0, 3)

  const pool = []
  const seenKeys = new Set()

  for (const st of candidateStyles) {
    const res = generateOutfits(clothes, st, weatherProfile, prefMap)
    if (res.outfits) {
      for (const outfit of res.outfits) {
        const key = outfit.items.map(i => i.id).sort().join('-')
        if (seenKeys.has(key)) continue
        seenKeys.add(key)

        // Son 2 gün içinde giyilmiş parça varsa tazelik puanını ayarla
        let freshnessDelta = 0
        for (const item of outfit.items) {
          const worn = formatLastWorn(item.lastWornAt)
          if (worn.days !== null && worn.days <= 1) freshnessDelta -= 8
          else if (worn.days === null || worn.days >= 7) freshnessDelta += 2
        }

        pool.push({
          ...outfit,
          styleId: st,
          styleLabel: STYLES.find(s => s.id === st)?.label,
          weatherId: weatherProfile,
          weatherLabel: WEATHERS.find(w => w.id === weatherProfile)?.label,
          dailyRankScore: outfit.total + freshnessDelta,
        })
      }
    }
  }

  pool.sort((a, b) => b.dailyRankScore - a.dailyRankScore)

  if (pool.length === 0) {
    return { error: ['Üst', 'Alt', 'Ayakkabı'], preferredStyle }
  }

  const picked = pool[variantIndex % pool.length]
  return {
    outfit: picked,
    totalVariants: pool.length,
    preferredStyle,
  }
}

// ─── Eksik Parça Zekası ──────────────────────────────────────────────────────

function countViableBaseCombos(clothes, scoreThreshold = 60) {
  const byCategory = groupByCat(clothes)
  const usts = byCategory.ust || []
  const alts = byCategory.alt || []
  const ayaks = byCategory.ayakkabi || []
  const dis = byCategory.dis_giyim || []

  if (!usts.length || !alts.length || !ayaks.length) return 0

  let count = 0
  const maxCheck = 12
  for (const u of usts.slice(0, maxCheck)) {
    for (const a of alts.slice(0, maxCheck)) {
      for (const ay of ayaks.slice(0, maxCheck)) {
        // Temel uyum kontrolü: en fazla 1 canlı renk
        const colors = [u.color, a.color, ay.color]
        const nonNeutral = colors.filter(c => !isNeutralColor(c))
        if (nonNeutral.length <= 1) {
          count++
          if (dis.length > 0) count++
        }
      }
    }
  }
  return count
}

const NEUTRAL_SET = new Set([
  'siyah', 'beyaz', 'gri', 'antrasit', 'lacivert', 'bej', 'krem', 'kahverengi', 'haki',
])

function isNeutralColor(colorId) {
  return NEUTRAL_SET.has(colorId)
}

function groupByCat(clothes) {
  const map = {}
  for (const item of clothes) {
    if (!map[item.category]) map[item.category] = []
    map[item.category].push(item)
  }
  return map
}

/**
 * Dolaba hangi kategori + renkte 1 parça eklendiğinde kaç yeni kombin açılacağını hesaplar.
 */
export function analyzeMissingPieces(clothes) {
  if (!clothes || clothes.length === 0) return []

  const byCat = groupByCat(clothes)
  const baseline = countViableBaseCombos(clothes)

  // Kullanıcının mevcut renklerini ve tarzlarını incele
  const existingStyles = [...new Set(clothes.flatMap(c => c.styles || []))]
  const targetStyles = existingStyles.length > 0 ? existingStyles : ['smart_casual', 'minimalist']

  const candidateCategories = ['ust', 'alt', 'ayakkabi', 'dis_giyim']
  const recommendations = []

  // Önce kritik eksik kategorilere öncelik ver
  for (const catId of candidateCategories) {
    const catCount = (byCat[catId] || []).length

    for (const colorId of VERSATILE_COLORS) {
      // Aynı kategori ve renkten zaten 2+ varsa yeni değer düşüktür
      const sameColorInCat = (byCat[catId] || []).filter(i => i.color === colorId).length
      if (sameColorInCat >= 2) continue

      const mockItem = {
        id: -999,
        category: catId,
        color: colorId,
        styles: targetStyles,
        weather: catId === 'dis_giyim' ? ['soguk', 'yagmurlu', 'ilik'] : ['sicak', 'ilik', 'soguk', 'yagmurlu'],
      }

      const simClothes = [...clothes, mockItem]
      const simCount = countViableBaseCombos(simClothes)
      let unlocked = simCount - baseline

      // Soğuk/yağmurlu için dış giyim bonusu
      if (catId === 'dis_giyim' && catCount === 0) {
        unlocked = Math.max(unlocked, (byCat.ust?.length || 1) * (byCat.alt?.length || 1))
      }

      // Aynı rengin diğer parçalarla "sandviç" uyumu bonusu
      let synergyBonus = 0
      if (catId === 'ayakkabi' && (byCat.ust || []).some(u => u.color === colorId)) {
        synergyBonus += 2
      }
      if (catId === 'ust' && (byCat.ayakkabi || []).some(a => a.color === colorId)) {
        synergyBonus += 2
      }
      if (catCount === 0) synergyBonus += 5

      if (unlocked > 0 || catCount === 0) {
        const catObj = CATEGORIES.find(c => c.id === catId)
        const colObj = COLORS.find(c => c.id === colorId)
        recommendations.push({
          category: catId,
          categoryLabel: catObj?.label || catId,
          color: colorId,
          colorLabel: colObj?.label || colorId,
          colorHex: colObj?.hex || '#71717A',
          unlockedCount: Math.max(1, unlocked),
          priorityScore: unlocked + synergyBonus - sameColorInCat * 3,
          isCriticalMissing: catCount === 0,
          reason:
            catCount === 0
              ? `Dolabında hiç ${catObj?.label} yok; eklersen ilk kombinlerin hemen açılır.`
              : `Mevcut parçalarınla +${Math.max(1, unlocked)} yeni kombin seçeneği oluşturur.`,
        })
      }
    }
  }

  // Her kategoriden en yüksek skorlu 1 öneri seç, ardından genel en iyi 3'ü döndür
  recommendations.sort((a, b) => b.priorityScore - a.priorityScore)

  const seenCats = new Set()
  const top3 = []
  for (const rec of recommendations) {
    if (seenCats.has(rec.category)) continue
    seenCats.add(rec.category)
    top3.push(rec)
    if (top3.length === 3) break
  }

  return top3
}

// ─── Kapsül Gardırop Asistanı ─────────────────────────────────────────────────

/**
 * Verilen parça sayısı (N) ile maksimum kombin ve mevsim kapsamı sunan
 * kapsül gardırop alt kümesini oluşturur.
 */
export function buildCapsuleWardrobe(clothes, targetSize = 12) {
  if (!clothes || clothes.length === 0) {
    return { items: [], totalCombos: 0, weatherCoverage: [] }
  }

  const limit = Math.min(targetSize, clothes.length)
  const byCat = groupByCat(clothes)

  // Her parçanın çok yönlülük skorunu hesapla
  const scoredItems = clothes.map(item => {
    let versatility = 0
    if (isNeutralColor(item.color)) versatility += 15
    versatility += (item.weather?.length || 0) * 5
    versatility += (item.styles?.length || 0) * 4
    versatility += Math.min(10, (item.wearCount || 0) * 2)
    return { item, versatility }
  }).sort((a, b) => b.versatility - a.versatility)

  const selected = []
  const selectedIds = new Set()

  const pickBestFromCategory = (catId) => {
    const found = scoredItems.find(s => s.item.category === catId && !selectedIds.has(s.item.id))
    if (found) {
      selected.push(found.item)
      selectedIds.add(found.item.id)
    }
  }

  // 1. Adım: Temel iskeleti kur (Üst, Alt, Ayakkabı, Dış Giyim)
  for (const catId of ['ust', 'alt', 'ayakkabi', 'dis_giyim']) {
    if (selected.length < limit) pickBestFromCategory(catId)
  }

  // 2. Adım: Kalan slotları kombin sayısını en çok artıran parçalarla doldur
  while (selected.length < limit) {
    const currentCombos = countViableBaseCombos(selected)
    let bestCandidate = null
    let bestGain = -Infinity

    for (const { item, versatility } of scoredItems) {
      if (selectedIds.has(item.id)) continue

      // Kategori dengesini koru (aksesuar tek başına kombin üretmez ama 1 tane iyidir)
      const sim = [...selected, item]
      const nextCombos = countViableBaseCombos(sim)
      const gain = (nextCombos - currentCombos) * 10 + versatility * 0.25

      if (gain > bestGain) {
        bestGain = gain
        bestCandidate = item
      }
    }

    if (!bestCandidate) break
    selected.push(bestCandidate)
    selectedIds.add(bestCandidate.id)
  }

  const totalCombos = countViableBaseCombos(selected)

  // Hangi hava koşullarında tam kombin çıkarabildiğini kontrol et
  const weatherCoverage = WEATHERS.map(w => {
    const hasUst = selected.some(i => i.category === 'ust' && (!i.weather?.length || i.weather.includes(w.id)))
    const hasAlt = selected.some(i => i.category === 'alt' && (!i.weather?.length || i.weather.includes(w.id)))
    const hasAyak = selected.some(i => i.category === 'ayakkabi')
    const needsDis = w.id === 'soguk' || w.id === 'yagmurlu'
    const hasDis = !needsDis || selected.some(i => i.category === 'dis_giyim')
    return {
      ...w,
      covered: hasUst && hasAlt && hasAyak && hasDis,
    }
  })

  return {
    items: selected,
    totalCombos,
    weatherCoverage,
    hasAllBaseCategories: Boolean(byCat.ust?.length && byCat.alt?.length && byCat.ayakkabi?.length),
  }
}
