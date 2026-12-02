import JSZip from 'jszip'
import { db, getItemImageBlob, getTodayKey } from '../db/database'
import { saveOrShareBlob } from './platformBridge'

function getExtensionFromMime(mime = '') {
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg'
  return 'png'
}

function getMimeFromPath(path = '') {
  if (path.endsWith('.webp')) return 'image/webp'
  if (path.endsWith('.jpg') || path.endsWith('.jpeg')) return 'image/jpeg'
  return 'image/png'
}

/**
 * Tüm IndexedDB verilerini (görsel Blob'ları + metadata) tek bir .zip dosyası olarak dışa aktarır.
 */
export async function exportWardrobeZip() {
  const [clothes, savedOutfits, wearLogs, preferences] = await Promise.all([
    db.clothes.toArray(),
    db.savedOutfits.toArray(),
    db.wearLogs.toArray(),
    db.preferences.toArray(),
  ])

  const zip = new JSZip()
  const imgFolder = zip.folder('images')

  const serializedClothes = clothes.map(item => {
    let imagePath = null
    const itemBlob = getItemImageBlob(item)
    if (itemBlob) {
      const ext = getExtensionFromMime(itemBlob.type)
      imagePath = `images/item-${item.id}.${ext}`
      zip.file(imagePath, itemBlob)
    }

    return {
      legacyId: item.id,
      imagePath,
      imageMime: itemBlob?.type || item.imageMime || 'image/png',
      category: item.category,
      color: item.color,
      styles: item.styles || [],
      weather: item.weather || [],
      wearCount: item.wearCount || 0,
      lastWornAt: item.lastWornAt ? new Date(item.lastWornAt).toISOString() : null,
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    }
  })

  // images klasörünün boş kalmaması için referansı tut
  void imgFolder

  const manifest = {
    app: 'Dolabım',
    version: 1,
    exportedAt: new Date().toISOString(),
    clothes: serializedClothes,
    savedOutfits: savedOutfits.map(o => ({
      itemIds: o.itemIds || [],
      style: o.style,
      weather: o.weather,
      score: o.score,
      createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : new Date().toISOString(),
    })),
    wearLogs: wearLogs.map(w => ({
      dateKey: w.dateKey,
      itemIds: w.itemIds || [],
      style: w.style || null,
      weather: w.weather || null,
      createdAt: w.createdAt ? new Date(w.createdAt).toISOString() : new Date().toISOString(),
    })),
    preferences: preferences.map(p => ({
      key: p.key,
      score: p.score,
      updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : new Date().toISOString(),
    })),
  }

  zip.file('manifest.json', JSON.stringify(manifest, null, 2))

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  })

  const fileName = `dolabim-yedek-${getTodayKey()}.zip`
  await saveOrShareBlob({
    blob: zipBlob,
    fileName,
    mimeType: 'application/zip',
    title: 'Dolabım Yedek Dosyası',
    text: 'Dolabım gardırop yedeği',
  })

  return {
    fileName,
    clothesCount: serializedClothes.length,
    outfitsCount: savedOutfits.length,
    logsCount: wearLogs.length,
  }
}

/**
 * Dışa aktarılmış .zip yedeğini okur ve IndexedDB'ye geri yükler.
 * mode: 'replace' | 'merge'
 */
export async function importWardrobeZip(file, { mode = 'replace' } = {}) {
  if (!file) throw new Error('Lütfen bir yedek dosyası seçin.')

  const zip = await JSZip.loadAsync(file)
  const manifestEntry = zip.file('manifest.json')
  if (!manifestEntry) {
    throw new Error('Geçersiz yedek dosyası (manifest.json bulunamadı).')
  }

  const manifest = JSON.parse(await manifestEntry.async('text'))
  if (!manifest || !Array.isArray(manifest.clothes)) {
    throw new Error('Yedek dosyası formatı bozuk.')
  }

  // Görsel verilerini bellek içinde hazırla (ArrayBuffer olarak)
  const preparedClothes = await Promise.all(
    manifest.clothes.map(async (c) => {
      let imageData = null
      let imageMime = c.imageMime || (c.imagePath ? getMimeFromPath(c.imagePath) : null)
      if (c.imagePath && zip.file(c.imagePath)) {
        imageData = await zip.file(c.imagePath).async('arraybuffer')
      }
      return {
        legacyId: c.legacyId,
        record: {
          imageData,
          imageMime,
          category: c.category,
          color: c.color,
          styles: c.styles || [],
          weather: c.weather || [],
          wearCount: c.wearCount || 0,
          lastWornAt: c.lastWornAt ? new Date(c.lastWornAt) : null,
          createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
        },
      }
    })
  )

  await db.transaction('rw', db.clothes, db.savedOutfits, db.wearLogs, db.preferences, async () => {
    if (mode === 'replace') {
      await Promise.all([
        db.clothes.clear(),
        db.savedOutfits.clear(),
        db.wearLogs.clear(),
        db.preferences.clear(),
      ])
    }

    const idMap = new Map()
    for (const entry of preparedClothes) {
      const newId = await db.clothes.add(entry.record)
      if (entry.legacyId !== undefined && entry.legacyId !== null) {
        idMap.set(entry.legacyId, newId)
      }
    }

    for (const o of (manifest.savedOutfits || [])) {
      const mappedIds = (o.itemIds || []).map(id => idMap.get(id)).filter(Boolean)
      if (mappedIds.length > 0) {
        await db.savedOutfits.add({
          itemIds: mappedIds,
          style: o.style,
          weather: o.weather,
          score: o.score,
          createdAt: o.createdAt ? new Date(o.createdAt) : new Date(),
        })
      }
    }

    for (const w of (manifest.wearLogs || [])) {
      const mappedIds = (w.itemIds || []).map(id => idMap.get(id)).filter(Boolean)
      if (mappedIds.length > 0) {
        await db.wearLogs.add({
          dateKey: w.dateKey,
          itemIds: mappedIds,
          style: w.style || null,
          weather: w.weather || null,
          createdAt: w.createdAt ? new Date(w.createdAt) : new Date(),
        })
      }
    }

    for (const p of (manifest.preferences || [])) {
      let key = p.key
      if (key?.startsWith('item:')) {
        const oldId = Number(key.slice(5))
        const newId = idMap.get(oldId)
        if (!newId) continue
        key = `item:${newId}`
      }
      if (key) {
        await db.preferences.put({
          key,
          score: p.score || 0,
          updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        })
      }
    }
  })

  return {
    clothesCount: preparedClothes.length,
    outfitsCount: (manifest.savedOutfits || []).length,
    logsCount: (manifest.wearLogs || []).length,
  }
}
