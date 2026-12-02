import Dexie from 'dexie'

export const db = new Dexie('dolabim')

db.version(1).stores({
  clothes: '++id, category, color, createdAt',
  savedOutfits: '++id, style, weather, createdAt',
})

db.version(2).stores({
  clothes: '++id, category, color, createdAt, lastWornAt',
  savedOutfits: '++id, style, weather, createdAt',
  wearLogs: '++id, dateKey, *itemIds, createdAt',
})

db.version(3).stores({
  clothes: '++id, category, color, createdAt, lastWornAt',
  savedOutfits: '++id, style, weather, createdAt',
  wearLogs: '++id, dateKey, *itemIds, createdAt',
  preferences: 'key',
})

// Helper: convert Blob URL to object URL
export function blobToUrl(blob) {
  if (!blob) return null
  return URL.createObjectURL(blob)
}

/**
 * Kıyafet kaydından (yeni ArrayBuffer veya eski Blob formatından) okunabilir Blob üretir.
 */
export function getItemImageBlob(item) {
  if (!item) return null
  if (item.imageData) {
    const buf = item.imageData
    const byteLength = buf.byteLength ?? buf.length ?? 0
    if (byteLength === 0) return null
    return new Blob([buf], { type: item.imageMime || 'image/png' })
  }
  if (item.imageBlob && item.imageBlob.size > 0) {
    return item.imageBlob
  }
  return null
}

/**
 * iOS WKWebView IndexedDB'de Blob güncelleme bozulmalarını önlemek için
 * görsel Blob'unu ArrayBuffer + MIME olarak serileştirir.
 */
export async function blobToStoredImage(blob) {
  if (!blob) return { imageData: null, imageMime: null }
  const imageData = await blob.arrayBuffer()
  return {
    imageData,
    imageMime: blob.type || 'image/png',
  }
}

/**
 * Yerel tarih anahtarı üretir (YYYY-MM-DD)
 */
export function getTodayKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function clampAffinity(val) {
  return Math.max(-15, Math.min(20, Number(val.toFixed(2))))
}

async function bumpPreference(key, delta) {
  if (!key || !delta) return
  const existing = await db.preferences.get(key)
  const nextScore = clampAffinity((existing?.score || 0) + delta)
  await db.preferences.put({
    key,
    score: nextScore,
    updatedAt: new Date(),
  })
}

/**
 * Kullanıcının kombin kaydetme / giyme / geçme aksiyonlarından tercih öğrenir.
 */
export async function recordPreferenceSignal({ style, items = [], delta = 1 }) {
  try {
    await db.transaction('rw', db.preferences, async () => {
      if (style) {
        await bumpPreference(`style:${style}`, delta)
      }
      for (const item of items) {
        if (!item) continue
        if (item.id) await bumpPreference(`item:${item.id}`, delta * 0.6)
        if (item.color) await bumpPreference(`color:${item.color}`, delta * 0.35)
      }
    })
  } catch (err) {
    console.warn('Preference update skipped:', err)
  }
}

export function buildPrefMapFromRows(rows = []) {
  const map = { styles: {}, colors: {}, items: {} }
  for (const row of rows) {
    if (!row?.key) continue
    if (row.key.startsWith('style:')) {
      map.styles[row.key.slice(6)] = row.score
    } else if (row.key.startsWith('color:')) {
      map.colors[row.key.slice(6)] = row.score
    } else if (row.key.startsWith('item:')) {
      map.items[row.key.slice(5)] = row.score
    }
  }
  return map
}

export async function getPreferenceMap() {
  const rows = await db.preferences.toArray()
  return buildPrefMapFromRows(rows)
}

export async function resetPreferences() {
  await db.preferences.clear()
}

/**
 * Seçilen kıyafet(ler)i bugünün giyim günlüğüne kaydeder ve parçaların son giyilme tarihini günceller.
 */
export async function logWearItems(itemIds, meta = {}) {
  const uniqueIds = [...new Set((itemIds || []).filter(Boolean))]
  if (uniqueIds.length === 0) return null

  const now = new Date()
  const dateKey = getTodayKey(now)
  const loadedItems = []

  // Transaction dışında: eski Blob kayıtlarını ArrayBuffer'a dönüştür (IDB Blob update hatasını önler)
  const migratedImages = new Map()
  for (const id of uniqueIds) {
    const existing = await db.clothes.get(id)
    if (existing && !existing.imageData && existing.imageBlob && existing.imageBlob.size > 0) {
      try {
        const stored = await blobToStoredImage(existing.imageBlob)
        if (stored.imageData && stored.imageData.byteLength > 0) {
          migratedImages.set(id, stored)
        }
      } catch { /* okuma başarısızsa mevcut kayda dokunma */ }
    }
  }

  const logId = await db.transaction('rw', db.clothes, db.wearLogs, async () => {
    for (const id of uniqueIds) {
      const item = await db.clothes.get(id)
      if (item) {
        loadedItems.push(item)
        const patch = {
          lastWornAt: now,
          wearCount: (item.wearCount || 0) + 1,
        }
        const migrated = migratedImages.get(id)
        if (migrated) {
          patch.imageData = migrated.imageData
          patch.imageMime = migrated.imageMime
          patch.imageBlob = null
        }
        await db.clothes.update(id, patch)
      }
    }

    return db.wearLogs.add({
      dateKey,
      itemIds: uniqueIds,
      style: meta.style || null,
      weather: meta.weather || null,
      createdAt: now,
    })
  })

  // Tercih öğrenimi: giyilen parçalar ve tarz için pozitif sinyal
  await recordPreferenceSignal({
    style: meta.style,
    items: loadedItems,
    delta: 1.5,
  })

  return logId
}

/**
 * Son giyilme tarihini okunabilir Türkçe etikete çevirir.
 */
export function formatLastWorn(lastWornAt) {
  if (!lastWornAt) {
    return { text: 'Hiç giyilmedi', days: null, isToday: false, isStale: false }
  }

  const wornDate = new Date(lastWornAt)
  const now = new Date()
  const startOfWorn = new Date(wornDate.getFullYear(), wornDate.getMonth(), wornDate.getDate())
  const startOfNow = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.max(0, Math.round((startOfNow - startOfWorn) / (1000 * 60 * 60 * 24)))

  if (diffDays === 0) {
    return { text: 'Bugün giyildi', days: 0, isToday: true, isStale: false }
  }
  if (diffDays === 1) {
    return { text: 'Dün giyildi', days: 1, isToday: false, isStale: false }
  }
  return {
    text: `${diffDays} gün önce`,
    days: diffDays,
    isToday: false,
    isStale: diffDays >= 30,
  }
}
