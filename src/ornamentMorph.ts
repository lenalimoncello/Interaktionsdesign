// Centers, half-widths, half-heights and rotations measured on the original JPEG (1280x1284).
type Ornament = readonly [x: number, y: number, rx: number, ry: number, degrees?: number]

const rectangles: Ornament[] = [
  [450, 132, 9, 29, 3], [427, 194, 4, 29, -3], [479, 228, 32, 62, -8],
  [523, 173, 6, 25, -8], [602, 175, 8, 20, 4], [404, 233, 7, 23, -4],
  [352, 235, 5, 22], [435, 232, 7, 23, -9], [580, 226, 5, 26, 1],
  [399, 325, 6, 26, -7], [359, 330, 4, 22, -5], [449, 320, 5, 29, -8],
  [470, 319, 4, 25, -6], [505, 361, 9, 21, -5], [480, 373, 5, 20, -9],
  [454, 373, 5, 23, 4], [386, 406, 5, 26, -2], [368, 413, 4, 19],
  [462, 438, 5, 18, -4], [497, 469, 10, 17, -4], [523, 474, 4, 23, 2],
  [548, 477, 10, 10, -4], [573, 468, 7, 14, -8], [351, 555, 6, 17, -3],
  [366, 555, 5, 19, -1], [442, 557, 4, 29], [492, 551, 5, 25, -2],
  [516, 560, 5, 33], [564, 576, 7, 16, -3], [422, 601, 4, 12, 2],
  [388, 646, 12, 37, -3], [578, 716, 15, 37, -2], [363, 759, 9, 23, -8],
  [406, 738, 5, 17, -5], [426, 689, 5, 23, -4], [374, 784, 8, 34, -3],
  [395, 783, 4, 30], [459, 784, 5, 22, -9], [495, 790, 7, 22, -8],
  [523, 819, 5, 24, -7], [557, 789, 5, 14, -7], [431, 848, 7, 14, 5],
  [491, 855, 10, 13, -2], [520, 858, 5, 11, 2], [567, 857, 5, 13, -3],
  [590, 859, 4, 13, 3], [394, 880, 6, 23, -4], [435, 936, 18, 50, -2],
  [489, 950, 4, 23, -3], [530, 901, 5, 27, -2], [553, 901, 4, 27, -3],
  [544, 959, 4, 26, -3], [575, 962, 11, 26, -4], [607, 965, 16, 47, -1],
  [527, 1037, 5, 10], [469, 1027, 5, 9], [427, 1003, 4, 23, -5],
]

const circles: Ornament[] = [
  [649, 333, 17, 9, -8], [684, 330, 12, 8, 10], [640, 352, 16, 10, -10],
  [669, 348, 17, 9], [685, 355, 11, 8], [675, 372, 14, 10, -8],
  [635, 369, 14, 9, 8], [764, 330, 12, 8, -10], [754, 347, 12, 8],
  [761, 373, 10, 7, 13], [815, 334, 9, 7], [742, 396, 15, 12, 14],
  [792, 415, 15, 15, -12], [694, 427, 15, 11, 20], [735, 432, 15, 10, -10],
  [715, 447, 17, 10, -5], [748, 452, 15, 12, -15], [671, 461, 15, 12, -12],
  [704, 474, 19, 13], [735, 472, 12, 8, 10], [741, 490, 16, 12, -20],
  [682, 494, 15, 10, -12], [607, 470, 10, 11, 10], [605, 493, 10, 11],
  [784, 462, 18, 20, -4], [841, 465, 22, 23], [863, 521, 12, 10],
  [776, 534, 26, 24, -14], [636, 540, 12, 10], [843, 561, 20, 20],
  [649, 565, 18, 10, 24], [672, 565, 10, 7, 13], [660, 583, 14, 11, -5],
  [631, 583, 17, 12, -9], [637, 600, 12, 9], [670, 601, 13, 9, -20],
  [799, 606, 33, 27, 14], [889, 586, 14, 12], [706, 606, 15, 11],
  [662, 642, 12, 10], [726, 646, 20, 15, -12], [784, 662, 22, 20],
  [872, 642, 19, 17, -12], [636, 677, 16, 13, -20], [711, 673, 12, 9, -9],
  [778, 702, 17, 16, -15], [845, 708, 37, 28, 17], [744, 707, 13, 9],
  [715, 719, 17, 12, -9], [736, 738, 12, 8, 2], [710, 742, 12, 9, -10],
  [780, 752, 15, 12, -10], [841, 771, 21, 17, -12], [914, 780, 23, 17, 8],
  [706, 786, 13, 10], [837, 833, 19, 16, -10], [735, 842, 20, 18, -8],
  [682, 849, 12, 9], [681, 888, 14, 10, 5], [709, 882, 15, 8, 14],
  [728, 891, 13, 9], [703, 903, 14, 10, -8], [677, 908, 15, 11, -10],
  [726, 920, 14, 10, 6], [748, 922, 11, 10, -9], [715, 935, 13, 9, -8],
  [672, 937, 13, 11, -18], [770, 891, 13, 11],
]

const WIDTH = 1280
const HEIGHT = 1284
const STRIDE = 8

function clampNum(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function prepare(ornaments: Ornament[], round: boolean) {
  const patches = ornaments.map(([x, y, rx, ry, degrees = 0]) => {
    const angle = (degrees * Math.PI) / 180
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const radius = Math.sqrt(rx * ry) * 1.09
    const tx = round ? radius : rx * 1.22
    const ty = round ? radius : ry * 1.22
    const padding = Math.max(4, Math.min(12, Math.min(rx, ry) * 0.48))
    const boundX = Math.ceil(Math.max(Math.abs(cos) * rx + Math.abs(sin) * ry, Math.abs(cos) * tx + Math.abs(sin) * ty) + padding)
    const boundY = Math.ceil(Math.max(Math.abs(sin) * rx + Math.abs(cos) * ry, Math.abs(sin) * tx + Math.abs(cos) * ty) + padding)
    return { x, y, rx, ry, tx, ty, cos, sin, padding, boundX, boundY }
  })
  const left = Math.max(0, Math.min(...patches.map((p) => p.x - p.boundX)))
  const top = Math.max(0, Math.min(...patches.map((p) => p.y - p.boundY)))
  const right = Math.min(WIDTH - 1, Math.max(...patches.map((p) => p.x + p.boundX)))
  const bottom = Math.min(HEIGHT - 1, Math.max(...patches.map((p) => p.y + p.boundY)))
  const width = Math.max(1, right - left + 1)
  const height = Math.max(1, bottom - top + 1)
  const pixels: number[] = []

  for (const p of patches) {
    for (let dy = -p.boundY; dy <= p.boundY; dy++) {
      for (let dx = -p.boundX; dx <= p.boundX; dx++) {
        const px = p.x + dx
        const py = p.y + dy
        if (px < left || px > right || py < top || py > bottom) continue

        const distance = Math.hypot(dx, dy)
        const ux = distance === 0 ? 1 : dx / distance
        const uy = distance === 0 ? 0 : dy / distance
        const ax = Math.abs(ux * p.cos + uy * p.sin)
        const ay = Math.abs(-ux * p.sin + uy * p.cos)
        const from = round ? 1 / Math.max(ax / p.rx, ay / p.ry) : 1 / Math.hypot(ax / p.rx, ay / p.ry)
        const to = round ? p.tx : 1 / Math.max(ax / p.tx, ay / p.ty)
        const edge = Math.max(from, to) + p.padding
        if (distance >= edge) continue
        pixels.push(
          (py - top) * width + (px - left),
          py * WIDTH + px,
          ux,
          uy,
          distance,
          from - to,
          edge,
          from,
        )
      }
    }
  }
  return { left, top, width, height, pixels: new Float32Array(pixels) }
}

let maps: { round: ReturnType<typeof prepare>; square: ReturnType<typeof prepare> } | undefined

export function createOrnamentMorph(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const source = document.createElement('canvas')
  source.width = WIDTH
  source.height = HEIGHT
  const original = source.getContext('2d')!
  original.drawImage(image, 0, 0, WIDTH, HEIGHT)
  const colors = original.getImageData(0, 0, WIDTH, HEIGHT).data
  maps ??= { round: prepare(rectangles, true), square: prepare(circles, false) }
  const makeLayer = (map: ReturnType<typeof prepare>) => ({
    ...map,
    imageData: context.createImageData(map.width, map.height),
    influence: new Float32Array(map.width * map.height),
  })
  const round = makeLayer(maps.round)
  const square = makeLayer(maps.square)
  let previous: typeof round | undefined

  return (value: number) => {
    const layer = value > 0 ? round : value < 0 ? square : undefined
    if (previous && layer !== previous) {
      context.clearRect(previous.left, previous.top, previous.width, previous.height)
    }
    previous = layer
    if (!layer) return
    const amount = Math.abs(value) / 100
    const { pixels, imageData, influence } = layer
    influence.fill(0)
    const target = imageData.data
    const strength = value < 0 ? 1.25 : 1

    for (let i = 0; i < pixels.length; i += STRIDE) {
      const dest = pixels[i]
      const origin = pixels[i + 1]
      const distance = pixels[i + 4]
      const difference = pixels[i + 5]
      const edge = pixels[i + 6]
      const shift = difference * amount * strength
      const from = pixels[i + 7]
      const boundary = Math.max(0.5, from - shift)
      const weight = distance <= boundary ? distance / boundary : Math.max(0, (edge - distance) / Math.max(0.5, edge - boundary))
      const priority = distance <= boundary ? 1 + (1 - weight) : weight
      if (priority <= influence[dest]) continue
      influence[dest] = priority
      const sampleX = clampNum(origin % WIDTH + pixels[i + 2] * shift * weight, 0, WIDTH - 1.001)
      const sampleY = clampNum(Math.floor(origin / WIDTH) + pixels[i + 3] * shift * weight, 0, HEIGHT - 1.001)
      const sx = Math.floor(sampleX)
      const sy = Math.floor(sampleY)
      const fx = sampleX - sx
      const fy = sampleY - sy
      const a = (sy * WIDTH + sx) * 4
      const b = a + 4
      const c = a + WIDTH * 4
      const d = c + 4
      for (let channel = 0; channel < 3; channel++) {
        const p00 = colors[a + channel]
        const p10 = colors[b + channel]
        const p01 = colors[c + channel]
        const p11 = colors[d + channel]
        const upper = p00 + (p10 - p00) * fx
        const lower = p01 + (p11 - p01) * fx
        target[dest * 4 + channel] = upper + (lower - upper) * fy
      }
      target[dest * 4 + 3] = 255
    }
    context.putImageData(imageData, layer.left, layer.top)
  }
}