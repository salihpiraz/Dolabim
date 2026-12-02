// ─── Sabitler ─────────────────────────────────────────────────────────────────

export const CATEGORIES = [
  { id: 'ust', label: 'Üst', emoji: '👕' },
  { id: 'alt', label: 'Alt', emoji: '👖' },
  { id: 'dis_giyim', label: 'Dış Giyim', emoji: '🧥' },
  { id: 'ayakkabi', label: 'Ayakkabı', emoji: '👟' },
  { id: 'aksesuar', label: 'Aksesuar', emoji: '⌚' },
]

export const COLORS = [
  { id: 'siyah',      label: 'Siyah',      hex: '#1a1a1a', neutral: true },
  { id: 'beyaz',      label: 'Beyaz',      hex: '#f5f5f5', neutral: true },
  { id: 'gri',        label: 'Gri',        hex: '#6b7280', neutral: true },
  { id: 'antrasit',   label: 'Antrasit',   hex: '#374151', neutral: true },
  { id: 'lacivert',   label: 'Lacivert',   hex: '#1e3a5f', neutral: true },
  { id: 'bej',        label: 'Bej',        hex: '#d4b896', neutral: true },
  { id: 'krem',       label: 'Krem',       hex: '#f5f0e8', neutral: true },
  { id: 'kahverengi', label: 'Kahverengi', hex: '#78350f', neutral: true },
  { id: 'haki',       label: 'Haki',       hex: '#6b7c47', neutral: true },
  { id: 'bordo',      label: 'Bordo',      hex: '#7f1d1d', neutral: false },
  { id: 'yesil',      label: 'Yeşil',      hex: '#166534', neutral: false },
  { id: 'mavi',       label: 'Mavi',       hex: '#1d4ed8', neutral: false },
  { id: 'diger',      label: 'Diğer',      hex: '#a855f7', neutral: false },
]

export const STYLES = [
  { id: 'old_money',    label: 'Old Money' },
  { id: 'smart_casual', label: 'Smart-Casual' },
  { id: 'sportif',      label: 'Sportif' },
  { id: 'minimalist',   label: 'Minimalist' },
  { id: 'sokak_stili',  label: 'Sokak Stili' },
]

export const WEATHERS = [
  { id: 'sicak',    label: 'Sıcak',    emoji: '☀️' },
  { id: 'ilik',     label: 'Ilık',     emoji: '🌤️' },
  { id: 'soguk',    label: 'Soğuk',    emoji: '❄️' },
  { id: 'yagmurlu', label: 'Yağmurlu', emoji: '🌧️' },
]

// ─── Tarz → Renk Paletleri ────────────────────────────────────────────────────

const STYLE_PALETTES = {
  old_money:    ['bej', 'krem', 'lacivert', 'beyaz', 'kahverengi', 'yesil', 'antrasit'],
  smart_casual: ['haki', 'antrasit', 'lacivert', 'bej', 'beyaz', 'siyah'],
  sportif:      ['lacivert', 'beyaz', 'siyah', 'gri', 'haki'],
  minimalist:   ['siyah', 'gri', 'beyaz', 'antrasit', 'krem', 'bej'],
  sokak_stili:  ['siyah', 'antrasit', 'gri', 'bordo', 'mavi', 'diger'],
}

const NEUTRAL_COLORS = new Set([
  'siyah', 'beyaz', 'gri', 'antrasit', 'lacivert', 'bej', 'krem', 'kahverengi', 'haki'
])

function isNeutral(colorId) {
  return NEUTRAL_COLORS.has(colorId)
}

// ─── Puanlama ─────────────────────────────────────────────────────────────────

function scoreStyleMatch(items, style) {
  const palette = STYLE_PALETTES[style] || []
  let matched = 0
  let total = 0
  for (const item of items) {
    if (!item) continue
    total++
    if (item.styles && item.styles.includes(style)) matched += 1.5
    if (palette.includes(item.color)) matched += 0.5
  }
  if (total === 0) return 0
  return Math.min(40, Math.round((matched / (total * 2)) * 40))
}

function scoreColorHarmony(items) {
  const colors = items.filter(Boolean).map(i => i.color)
  if (colors.length === 0) return 0

  let score = 35
  const nonNeutral = colors.filter(c => !isNeutral(c))

  // 2+ canlı renk ceza
  if (nonNeutral.length >= 2) score -= 20
  // Hepsi nötr bonus
  if (nonNeutral.length === 0) score = Math.min(score + 5, 35)

  // Sandviç kuralı: ayakkabı ile üst/dış giyim aynı/yakın renk
  const ust = items.find(i => i && i.category === 'ust')
  const dis = items.find(i => i && i.category === 'dis_giyim')
  const ayak = items.find(i => i && i.category === 'ayakkabi')
  if (ayak) {
    if ((ust && ust.color === ayak.color) || (dis && dis.color === ayak.color)) {
      score = Math.min(score + 10, 35)
    }
  }

  return Math.max(0, score)
}

function scoreWeather(items, weather) {
  let score = 0
  const coldOrRainy = weather === 'soguk' || weather === 'yagmurlu'
  const hasDis = items.some(i => i && i.category === 'dis_giyim')

  for (const item of items) {
    if (!item) continue
    if (item.weather && item.weather.includes(weather)) score += 6
  }

  if (coldOrRainy && hasDis) score += 5
  if (coldOrRainy && !hasDis) score -= 10

  return Math.max(0, Math.min(25, score))
}

function scorePreference(combo, style, prefMap) {
  if (!prefMap) return 0
  let raw = (prefMap.styles?.[style] || 0) * 0.4
  let itemSum = 0
  let count = 0
  for (const item of combo) {
    if (!item) continue
    count++
    itemSum += (prefMap.items?.[String(item.id)] || 0) * 0.6
    itemSum += (prefMap.colors?.[item.color] || 0) * 0.35
  }
  if (count > 0) raw += itemSum / count
  return Math.max(-8, Math.min(10, Math.round(raw)))
}

function scoreOutfit(combo, style, weather, prefMap = null) {
  const styleScore = scoreStyleMatch(combo, style)
  const colorScore = scoreColorHarmony(combo)
  const weatherScore = scoreWeather(combo, weather)
  const prefBonus = scorePreference(combo, style, prefMap)
  const total = Math.max(0, Math.min(100, styleScore + colorScore + weatherScore + prefBonus))
  return { total, styleScore, colorScore, weatherScore, prefBonus }
}

// ─── Kombinasyon Üretici ───────────────────────────────────────────────────────

function cartesian(...arrays) {
  return arrays.reduce((acc, arr) => {
    const result = []
    for (const a of acc) {
      for (const b of arr) {
        result.push([...a, b])
      }
    }
    return result
  }, [[]])
}

export function generateOutfits(clothes, style, weather, prefMap = null) {
  const byCategory = {}
  for (const c of clothes) {
    if (!byCategory[c.category]) byCategory[c.category] = []
    byCategory[c.category].push(c)
  }

  const usts = byCategory['ust'] || []
  const alts = byCategory['alt'] || []
  const ayakkabis = byCategory['ayakkabi'] || []
  const disGiyims = byCategory['dis_giyim'] || []
  const aksesuarlar = byCategory['aksesuar'] || []

  // Eksik kategori kontrolü
  const missing = []
  if (usts.length === 0) missing.push('Üst')
  if (alts.length === 0) missing.push('Alt')
  if (ayakkabis.length === 0) missing.push('Ayakkabı')

  if (missing.length > 0) {
    return { error: missing }
  }

  const coldOrRainy = weather === 'soguk' || weather === 'yagmurlu'

  // Temel kombinasyonlar: üst × alt × ayakkabı
  const baseCombos = cartesian(usts, alts, ayakkabis)

  const results = []

  for (const [ust, alt, ayak] of baseCombos) {
    // Dış giyim ekle
    const disOptions = coldOrRainy && disGiyims.length > 0
      ? disGiyims
      : [null, ...disGiyims]

    for (const dis of disOptions) {
      // Aksesuar ekle (isteğe bağlı, en fazla 1)
      const akOptions = [null, ...aksesuarlar.slice(0, 3)]
      for (const ak of akOptions) {
        const combo = [ust, alt, ayak, dis, ak].filter(Boolean)
        const scores = scoreOutfit(combo, style, weather, prefMap)
        results.push({
          items: combo,
          ...scores,
          tags: buildTags(scores, combo, style, weather),
        })
      }
    }
  }

  // En yüksek puanlı 3 benzersiz kombinasyon
  results.sort((a, b) => b.total - a.total)

  // Aynı üst+alt+ayak ile birden fazla sonuç olmasın (sadece en iyisini al)
  const seen = new Set()
  const top3 = []
  for (const r of results) {
    const key = r.items
      .filter(i => ['ust','alt','ayakkabi'].includes(i.category))
      .map(i => i.id)
      .sort()
      .join('-')
    if (!seen.has(key)) {
      seen.add(key)
      top3.push(r)
      if (top3.length === 3) break
    }
  }

  return { outfits: top3 }
}

function buildTags(scores, combo, style, weather) {
  const tags = []
  if (scores.styleScore >= 30) tags.push(`${STYLES.find(s=>s.id===style)?.label} uyumu ✓`)
  if (scores.colorScore >= 30) tags.push('Renk dengesi ✓')
  if (scores.weatherScore >= 20) tags.push(`${WEATHERS.find(w=>w.id===weather)?.label} için ideal`)
  const hasDis = combo.some(i => i.category === 'dis_giyim')
  if (hasDis) tags.push('Dış giyim dahil')
  const hasAk = combo.some(i => i.category === 'aksesuar')
  if (hasAk) tags.push('Aksesuar tamamlayıcı')
  if (scores.prefBonus >= 4) tags.push('Tercihine özel ★')
  return tags
}
