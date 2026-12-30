// src/flowerGrowth.ts
const WIDTH = 1280
const HEIGHT = 1284

interface KlimtFlowerPatch {
  baseX: number
  baseY: number
  riseDistance: number
  radius: number
  phase: number
  speed: number
  sprite: HTMLCanvasElement
}

let cachedSprite: HTMLImageElement | null = null
let cachedFlowers: KlimtFlowerPatch[] | null = null

function createFlowerSprite(
  sourceCanvas: HTMLCanvasElement,
  cx: number,
  cy: number,
  radius: number,
): HTMLCanvasElement {
  const size = Math.ceil(radius * 2 + 6)
  const sprite = document.createElement('canvas')
  sprite.width = size
  sprite.height = size
  const sctx = sprite.getContext('2d')!

  sctx.save()
  sctx.beginPath()
  sctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2)
  sctx.clip()

  sctx.drawImage(
    sourceCanvas,
    cx - radius,
    cy - radius,
    radius * 2,
    radius * 2,
    (size - radius * 2) / 2,
    (size - radius * 2) / 2,
    radius * 2,
    radius * 2,
  )

  // Weicher radialer Rand, damit die ausgeschnittene Blüte natürlich mit dem Bild verschmilzt
  const grad = sctx.createRadialGradient(
    size / 2,
    size / 2,
    radius * 0.78,
    size / 2,
    size / 2,
    radius,
  )
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  sctx.globalCompositeOperation = 'destination-in'
  sctx.fillStyle = grad
  sctx.fillRect(0, 0, size, size)

  sctx.restore()
  return sprite
}

function buildKlimtFlowers(image: HTMLImageElement): KlimtFlowerPatch[] {
  const source = document.createElement('canvas')
  source.width = WIDTH
  source.height = HEIGHT
  const octx = source.getContext('2d')!
  octx.drawImage(image, 0, 0, WIDTH, HEIGHT)
  const data = octx.getImageData(0, 0, WIDTH, HEIGHT).data

  // Suche im Wiesenbereich nach farbkräftigen Blüten-Pixeln (Violett, Blau, Rot/Pink, kräftiges Gelb/Weiß)
  const candidates: { x: number; y: number; score: number; radius: number }[] = []

  for (let y = 1010; y < 1265; y += 4) {
    for (let x = 20; x < 1010; x += 4) {
      const idx = (y * WIDTH + x) * 4
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]

      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const sat = maxC - minC

      const isVioletOrBlue = b > g + 18 && b > 95
      const isWarmOrBrightAccent = sat > 55 && maxC > 110

      if (isVioletOrBlue || isWarmOrBrightAccent) {
        candidates.push({
          x,
          y,
          score: isVioletOrBlue ? b - g + sat : sat + maxC * 0.3,
          radius: isVioletOrBlue ? 18 + (x % 9) : 13 + (y % 7),
        })
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score)

  const selected: KlimtFlowerPatch[] = []
  const minDistSq = 19 * 19

  for (let i = 0; i < candidates.length && selected.length < 240; i++) {
    const c = candidates[i]
    let tooClose = false
    for (const existing of selected) {
      const dx = existing.baseX - c.x
      const dy = existing.baseY - c.y
      if (dx * dx + dy * dy < minDistSq) {
        tooClose = true
        break
      }
    }
    if (tooClose) continue

    selected.push({
      baseX: c.x,
      baseY: c.y,
      // Steighöhe ca. 260 bis 560 px nach oben, also bis weit in die Bildmitte
      riseDistance: 260 + ((i * 53) % 301),
      radius: c.radius,
      phase: i * 0.7,
      speed: 0.9 + ((i * 7) % 10) * 0.1,
      sprite: createFlowerSprite(source, c.x, c.y, c.radius),
    })
  }

  return selected
}

export function renderKlimtFlowers(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  growth: number, // 0 bis 100
  wind: number, // 0 bis 100
  time: number,
) {
  ctx.clearRect(0, 0, WIDTH, HEIGHT)
  if (!image || growth <= 0) return

  if (!cachedFlowers || cachedSprite !== image) {
    cachedSprite = image
    cachedFlowers = buildKlimtFlowers(image)
  }

  const t = growth / 100
  const windFactor = (wind / 100) * 40 // vorher 18

  for (const flower of cachedFlowers) {
    // Wellenförmiger Wind plus langsame Böen; höhere Blumen schwingen weiter aus
    const wave =
      Math.sin(time * 0.0018 * flower.speed + flower.phase) +
      0.35 * Math.sin(time * 0.0007 * flower.speed + flower.phase * 1.7)
    const heightBoost = 0.6 + (flower.riseDistance * t) / 600
    const sway = wave * windFactor * t * heightBoost
    const currentY = flower.baseY - flower.riseDistance * t
    const currentX = flower.baseX + sway

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(flower.baseX, flower.baseY + 8)
    ctx.quadraticCurveTo(
      flower.baseX + sway * 0.45,
      (flower.baseY + currentY) * 0.5 + 4,
      currentX,
      currentY,
    )
    ctx.strokeStyle = 'rgba(78, 118, 52, 0.95)'
    ctx.lineWidth = 2.4
    ctx.stroke()

    const scale = 0.75 + 0.25 * t
    const drawSize = flower.sprite.width * scale
    ctx.globalAlpha = Math.min(1, t * 5)
    ctx.drawImage(
      flower.sprite,
      currentX - drawSize / 2,
      currentY - drawSize / 2,
      drawSize,
      drawSize,
    )
    ctx.restore()
  }
}