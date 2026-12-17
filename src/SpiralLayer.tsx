import { useEffect, useRef } from 'react'

// Mitte und Radien der Spiralen (Medaillons und Sessel), gemessen im 1415 × 1416 px großen Bild.
// [x, y, radiusX, radiusY, Richtung]
const SPIRALS = [
  [1086, 98, 51, 39, 1],
  [1096, 183, 52, 37, -1],
  [1196, 271, 52, 40, 1],
  [1186, 366, 50, 39, -1],
  [1084, 345, 54, 38, 1],
  [746, 245, 50, 35, -1],
  // Sessel links
  [471, 649, 14, 14, -1],
  [463, 676, 12, 12, 1],
  [502, 670, 16, 16, -1],
  [482, 696, 12, 12, 1],
  [512, 712, 16, 16, -1],
  [498, 752, 10, 10, 1],
  [524, 748, 10, 10, -1],
  [525, 771, 9, 9, 1],
  [553, 764, 18, 18, -1],
  [533, 799, 14, 14, 1],
  [501, 790, 11, 11, -1],
  [524, 836, 19, 19, 1],
  [572, 804, 12, 12, -1],
  [533, 601, 14, 14, 1],
  [533, 649, 12, 12, -1],
  [557, 636, 12, 12, 1],
  [578, 620, 14, 14, -1],
  [548, 691, 17, 17, 1],
  [580, 683, 14, 14, -1],
  [602, 713, 18, 18, 1],
  [610, 664, 16, 16, -1],
  [640, 663, 12, 12, 1],
  [627, 621, 13, 13, -1],
  [662, 645, 16, 16, 1],
  [600, 602, 11, 11, -1],
  [634, 594, 12, 12, 1],
  [679, 618, 11, 11, -1],
  [636, 695, 13, 13, 1],
  [669, 713, 11, 11, -1],
  [642, 723, 10, 10, 1],
  [628, 749, 14, 14, -1],
  [593, 756, 12, 12, 1],
  [550, 574, 14, 14, -1],
  [581, 566, 10, 10, 1],
  // Sessel rechts
  [1114, 574, 12, 12, -1],
  [1140, 565, 10, 10, 1],
  [1170, 574, 17, 17, -1],
  [1164, 551, 12, 12, 1],
  [1230, 566, 14, 14, -1],
  [1106, 600, 11, 11, 1],
  [1110, 624, 16, 16, -1],
  [1142, 610, 12, 12, 1],
  [1176, 602, 10, 10, -1],
  [1200, 594, 13, 13, 1],
  [1200, 616, 13, 13, -1],
  [1238, 630, 10, 10, 1],
  [1101, 661, 13, 13, -1],
  [1142, 668, 12, 12, 1],
  [1183, 652, 12, 12, -1],
  [1206, 669, 15, 15, 1],
  [1233, 671, 10, 10, -1],
  [1121, 695, 11, 11, 1],
  [1174, 692, 18, 18, -1],
  [1146, 719, 11, 11, 1],
  [1118, 732, 12, 12, -1],
  [1186, 724, 12, 12, 1],
  [1156, 744, 14, 14, -1],
  [1195, 766, 16, 16, 1],
  [1162, 808, 19, 19, -1],
  [1185, 847, 10, 10, 1],
  // Sessel, Ränder
  [579, 544, 10, 8, -1],
  [470, 625, 9, 9, 1],
  [501, 623, 12, 12, -1],
  [658, 604, 8, 8, 1],
  [660, 685, 9, 9, -1],
  [668, 712, 11, 11, 1],
  [655, 742, 10, 10, -1],
  [574, 804, 12, 12, 1],
  [534, 878, 11, 10, -1],
  [560, 862, 11, 8, 1],
  [1086, 559, 10, 10, -1],
  [1165, 550, 14, 8, 1],
  [1225, 566, 14, 10, -1],
  [1216, 784, 7, 16, 1],
  [1222, 818, 6, 14, -1],
  [1206, 855, 7, 14, 1],
  [1221, 875, 8, 14, -1],
  [1264, 856, 8, 12, 1],
  [1251, 899, 10, 12, -1],
  [1232, 764, 6, 14, 1],
] as const

// Schneidet ein Medaillon aus, entzerrt es zum Kreis und macht den Rand weich.
function createPatch(image: HTMLImageElement, x: number, y: number, rx: number, ry: number) {
  const k = image.naturalWidth / 1415
  const size = Math.ceil(2 * rx * k)
  const patch = document.createElement('canvas')
  patch.width = patch.height = size
  const ctx = patch.getContext('2d')!
  ctx.drawImage(image, (x - rx) * k, (y - ry) * k, 2 * rx * k, 2 * ry * k, 0, 0, size, size)
  const r = size / 2
  const fade = ctx.createRadialGradient(r, r, r * 0.82, r, r, r)
  fade.addColorStop(0, '#000')
  fade.addColorStop(1, 'transparent')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, size, size)
  return patch
}

export function SpiralLayer({ image, speed }: { image: HTMLImageElement | null; speed: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const speedRef = useRef(speed)

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!image || !canvas || !ctx) return

    let frame = 0
    let last: number | null = null
    let angle = 0

    const start = () => {
      canvas.width = 1415
      canvas.height = 1416
      const patches = SPIRALS.map(([x, y, rx, ry]) => createPatch(image, x, y, rx, ry))

      const render = (time: number) => {
        if (last !== null) angle += ((time - last) / 1000) * (speedRef.current / 100) * 1.5
        last = time
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        SPIRALS.forEach(([x, y, rx, ry, dir], i) => {
          ctx.save()
          ctx.translate(x, y)
          ctx.scale(1, ry / rx)
          ctx.rotate(angle * dir)
          ctx.drawImage(patches[i], -rx, -rx, 2 * rx, 2 * rx)
          ctx.restore()
        })
        frame = requestAnimationFrame(render)
      }
      frame = requestAnimationFrame(render)
    }

    if (image.complete && image.naturalWidth > 0) start()
    else image.addEventListener('load', start, { once: true })

    return () => {
      cancelAnimationFrame(frame)
      image.removeEventListener('load', start)
    }
  }, [image])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}