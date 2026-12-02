import { getItemImageBlob } from '../db/database'
import { CATEGORIES, COLORS } from './outfitEngine'
import { saveOrShareBlob } from './platformBridge'

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null)
    reader.onerror = () => resolve(null)
    reader.readAsDataURL(blob)
  })
}

function loadImageFromBlob(blob) {
  return new Promise((resolve) => {
    if (!blob) { resolve(null); return }
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = async () => {
      URL.revokeObjectURL(url)
      // iOS WKWebView'da blob: URL başarısız olursa DataURL ile tekrar dene
      const dataUrl = await blobToDataUrl(blob)
      if (!dataUrl) { resolve(null); return }
      const fallbackImg = new Image()
      fallbackImg.onload = () => resolve(fallbackImg)
      fallbackImg.onerror = () => resolve(null)
      fallbackImg.src = dataUrl
    }
    img.src = url
  })
}

/**
 * Bir kombini şık 1080x1350 PNG kartına dönüştürür ve paylaşır/indirir.
 */
export async function exportOutfitToPng({ items, score, styleLabel, weatherLabel, tags = [] }) {
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // Arka plan
  ctx.fillStyle = '#09090B'
  ctx.fillRect(0, 0, W, H)

  // Üst sıcak krem/altın radyal ışıma
  const glow = ctx.createRadialGradient(W / 2, 120, 20, W / 2, 120, 520)
  glow.addColorStop(0, 'rgba(228, 213, 183, 0.14)')
  glow.addColorStop(1, 'rgba(9, 9, 11, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, 640)

  // Dış çerçeve çizgisi
  ctx.strokeStyle = '#27272A'
  ctx.lineWidth = 3
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 44)
  ctx.stroke()

  // Üst başlık
  ctx.fillStyle = '#E4D5B7'
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText('DOLABIM · AKILLI KOMBİN', 84, 116)

  ctx.fillStyle = '#FAFAFA'
  ctx.font = '700 54px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  const titleText = [styleLabel, weatherLabel].filter(Boolean).join(' · ') || 'Günün Kombini'
  ctx.fillText(titleText, 84, 184)

  // Sağ üst uyum skoru rozeti
  if (typeof score === 'number') {
    const badgeW = 168
    const badgeH = 74
    const badgeX = W - 84 - badgeW
    const badgeY = 98
    ctx.fillStyle = 'rgba(228, 213, 183, 0.14)'
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 37)
    ctx.fill()
    ctx.strokeStyle = 'rgba(228, 213, 183, 0.45)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = '#E4D5B7'
    ctx.font = '700 36px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`%${score}`, badgeX + badgeW / 2, badgeY + 49)
    ctx.textAlign = 'left'
  }

  // Kıyafet ızgara alanı
  const validItems = (items || []).slice(0, 6)
  const loadedImages = await Promise.all(validItems.map(item => loadImageFromBlob(getItemImageBlob(item))))

  const areaX = 84
  const areaY = 236
  const areaW = W - 168
  const areaH = 850
  const gap = 28

  const cols = validItems.length <= 2 ? validItems.length : validItems.length <= 4 ? 2 : 3
  const rows = Math.ceil(validItems.length / cols) || 1
  const cellW = (areaW - gap * (cols - 1)) / cols
  const cellH = (areaH - gap * (rows - 1)) / rows

  validItems.forEach((item, idx) => {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    const x = areaX + col * (cellW + gap)
    const y = areaY + row * (cellH + gap)

    // Kart arka planı
    ctx.fillStyle = '#18181B'
    drawRoundedRect(ctx, x, y, cellW, cellH, 32)
    ctx.fill()
    ctx.strokeStyle = '#27272A'
    ctx.lineWidth = 2
    ctx.stroke()

    const img = loadedImages[idx]
    const pad = 28
    const imgBoxH = cellH - 86
    const imgBoxW = cellW - pad * 2

    if (img) {
      const scale = Math.min(imgBoxW / img.width, imgBoxH / img.height)
      const dw = img.width * scale
      const dh = img.height * scale
      const dx = x + (cellW - dw) / 2
      const dy = y + pad + (imgBoxH - dh) / 2
      ctx.drawImage(img, dx, dy, dw, dh)
    }

    // Alt etiket (renk noktası + kategori)
    const cat = CATEGORIES.find(c => c.id === item.category)
    const colObj = COLORS.find(c => c.id === item.color)
    const labelY = y + cellH - 32

    if (colObj) {
      ctx.beginPath()
      ctx.arc(x + 36, labelY - 8, 9, 0, Math.PI * 2)
      ctx.fillStyle = colObj.hex
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }

    ctx.fillStyle = '#D4D4D8'
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    ctx.fillText(cat?.label || '', x + (colObj ? 58 : 28), labelY)
  })

  // Etiketler
  if (tags.length > 0) {
    let tx = 84
    const ty = 1140
    ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    for (const tag of tags.slice(0, 3)) {
      const tw = ctx.measureText(tag).width + 44
      if (tx + tw > W - 84) break
      ctx.fillStyle = '#18181B'
      drawRoundedRect(ctx, tx, ty, tw, 50, 25)
      ctx.fill()
      ctx.strokeStyle = '#27272A'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#A1A1AA'
      ctx.fillText(tag, tx + 22, ty + 33)
      tx += tw + 14
    }
  }

  // Alt imza
  ctx.fillStyle = '#52525B'
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText(new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), 84, H - 84)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#E4D5B7'
  ctx.fillText('dolabım.app', W - 84, H - 84)
  ctx.textAlign = 'left'

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1.0))
  if (!blob) throw new Error('PNG oluşturulamadı')

  const fileName = `dolabim-kombin-${Date.now()}.png`
  const titleTextClean = [styleLabel, weatherLabel].filter(Boolean).join(' · ') || 'Günün Kombini'

  return saveOrShareBlob({
    blob,
    fileName,
    mimeType: 'image/png',
    title: 'Dolabım Kombinim',
    text: `${titleTextClean} kombinim`,
  })
}
