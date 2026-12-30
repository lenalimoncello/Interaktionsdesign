import { useEffect, useRef, useState } from 'react'
import bgUrl from './assets/ritter_hintergrund.jpeg'
import knightUrl from './assets/ritter_ganz.png'
import knightLanceUrl from './assets/ritter_lanze.png'
import spiralUrl from './assets/spirale.png'
import eyeUrl from './assets/auge.png'

const W = 960
const H = 420
const GROUND = 365
const GRAVITY = 2400
const JUMP = 960
const KH = 210
const KX = 70

type Obstacle = {
  type: 'spiral' | 'eye'
  x: number
  y: number
  w: number
  h: number
}

type GoldenKnightGameProps = {
  onClose: () => void
  isFullscreen?: boolean
  onToggleFullscreen?: () => void
}

export default function GoldenKnightGame({
  onClose,
  isFullscreen = false,
  onToggleFullscreen,
}: GoldenKnightGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [lanceDown, setLanceDown] = useState(false)
  const lanceRef = useRef(false)

  useEffect(() => {
    lanceRef.current = lanceDown
  }, [lanceDown])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const bg = new Image()
    bg.src = bgUrl
    const knight = new Image()
    knight.src = knightUrl
    const knightLance = new Image()
    knightLance.src = knightLanceUrl
    const spiral = new Image()
    spiral.src = spiralUrl
    const eye = new Image()
    eye.src = eyeUrl

    let state: 'start' | 'run' | 'over' = 'start'
    let y = 0
    let vy = 0
    let speed = 340
    let dist = 0
    let bonus = 0
    let best = 0
    let nextIn = 460
    let obstacles: Obstacle[] = []
    let last = 0
    let overAt = 0
    let frame = 0

    function score() {
      return Math.floor(dist / 20) + bonus
    }

    function startOrRestart() {
      if (state === 'over' && performance.now() - overAt < 500) return
      state = 'run'
      y = vy = dist = bonus = 0
      speed = 340
      nextIn = 460
      obstacles = []
    }

    function jump() {
      if (state === 'run') {
        if (y === 0) vy = JUMP
        return
      }
      startOrRestart()
    }

    function drawBackground() {
      const c = ctx!
      if (!bg.complete || !bg.naturalWidth) return

      const tileW = (H / bg.naturalHeight) * bg.naturalWidth
      const period = tileW * 2
      const offset = (((dist * 0.45) % period) + period) % period

      for (let i = -1; i * tileW - offset < W + tileW; i++) {
        const x = i * tileW - offset
        const mirror = ((i % 2) + 2) % 2 === 1
        c.save()
        c.translate(mirror ? x + tileW : x, 0)
        c.scale(mirror ? -1 : 1, 1)
        c.drawImage(bg, 0, 0, tileW + 1, H)
        c.restore()
      }
    }

    function update(dt: number) {
      speed = Math.min(720, speed + 7 * dt)
      dist += speed * dt

      const lowered = lanceRef.current
      const g = lowered && y > 0 ? GRAVITY * 1.45 : GRAVITY
      vy -= g * dt
      y = Math.max(0, y + vy * dt)
      if (y === 0) vy = 0

      nextIn -= speed * dt
      if (nextIn <= 0) {
        const isEye = dist > 500 && Math.random() < 0.45
        if (isEye) {
          obstacles.push({ type: 'eye', x: W, y: 195 + Math.random() * 20, w: 92, h: 48 })
        } else {
          const size = 60 + Math.random() * 15
          obstacles.push({ type: 'spiral', x: W, y: 0, w: size, h: size })
        }
        nextIn = speed * (1.0 + Math.random() * 0.75)
      }

      for (const o of obstacles) o.x -= speed * dt
      obstacles = obstacles.filter((o) => o.x + o.w > 0)

      const pLeft = KX + 20
      const pRight = KX + 145
      const pBottom = y
      const pTop = y + KH * 0.9

      const hit = obstacles.some((o) => {
        const oLeft = o.x + 8
        const oRight = o.x + o.w - 8
        const oBottom = o.y + 6
        const oTop = o.y + o.h - 6
        return pRight > oLeft && pLeft < oRight && pTop > oBottom && pBottom < oTop
      })

      if (hit) {
        state = 'over'
        overAt = performance.now()
        best = Math.max(best, score())
      }
    }

    function draw() {
      const c = ctx!
      c.fillStyle = '#2b2a14'
      c.fillRect(0, 0, W, H)
      drawBackground()

      for (const o of obstacles) {
        const dy = GROUND - o.y - o.h
        if (o.type === 'spiral' && spiral.complete && spiral.naturalWidth) {
          c.save()
          c.translate(o.x + o.w / 2, dy + o.h / 2)
          c.rotate(-(dist * 0.015))
          c.drawImage(spiral, -o.w / 2, -o.h / 2, o.w, o.h)
          c.restore()
        }
      }

      const activeSprite =
        lanceRef.current && knightLance.complete && knightLance.naturalWidth
          ? knightLance
          : knight

      if (activeSprite.complete && activeSprite.naturalWidth) {
        const running = state === 'run' && y === 0
        const bob = running ? Math.abs(Math.sin(dist / 35)) * 4 : 0
        const tilt = running ? Math.sin(dist / 35) * 0.025 : -vy * 0.00012
        const drawW = activeSprite === knightLance ? 280 : 215
        const drawH = drawW * (activeSprite.naturalHeight / activeSprite.naturalWidth)

        const anchorX = KX + 85
        const anchorY = GROUND - y - bob

        c.save()
        c.translate(anchorX, anchorY)
        c.scale(-1, 1)
        c.rotate(-tilt)
        c.drawImage(activeSprite, -drawW / 2, -drawH, drawW, drawH)
        c.restore()

        for (const o of obstacles) {
          if (o.type === 'eye' && eye.complete && eye.naturalWidth) {
            const dy = GROUND - o.y - o.h
            const float = Math.sin(dist * 0.02 + o.x * 0.01) * 4
            c.drawImage(eye, o.x, dy + float, o.w, o.h)
          }
        }
      }

      c.fillStyle = '#f5f5f5'
      c.font = '20px Georgia, serif'
      c.textAlign = 'right'
      c.shadowColor = 'rgba(0,0,0,0.8)'
      c.shadowBlur = 4
      c.fillText(`${score()}   Rekord ${best}`, W - 20, 32)
      c.shadowBlur = 0

      if (state !== 'run') {
        c.textAlign = 'center'
        c.font = '24px Georgia, serif'
        c.fillStyle = '#f5f5f5'
        c.shadowColor = 'rgba(0,0,0,0.9)'
        c.shadowBlur = 6
        c.fillText(
          state === 'start'
            ? 'Leertaste / ↑ Springen  ·  ↓ Lanze senken'
            : 'Gestürzt! Leertaste oder Tippen für Neustart',
          W / 2,
          110
        )
        c.shadowBlur = 0
      }
    }

    function loop(time: number) {
      const dt = last ? Math.min(0.033, (time - last) / 1000) : 0
      last = time
      if (state === 'run') update(dt)
      draw()
      frame = requestAnimationFrame(loop)
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.code === 'Escape') {
        onClose()
        return
      }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault()
        if (!e.repeat) jump()
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault()
        setLanceDown(true)
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        setLanceDown(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    canvas.addEventListener('pointerdown', jump)
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      canvas.removeEventListener('pointerdown', jump)
    }
  }, [onClose])

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden bg-neutral-950 text-neutral-100"
      role="dialog"
      aria-label="Der Goldene Ritter"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-800 px-4 py-2.5">
        <span className="font-serif text-sm tracking-wide">Der Goldene Ritter</span>
        <div className="flex items-center gap-2">
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild starten'}
              title={isFullscreen ? 'Vollbild beenden' : 'Vollbild starten'}
              className="cursor-pointer rounded border border-neutral-600 px-2 py-1 text-xs hover:bg-neutral-100 hover:text-neutral-900"
            >
              {isFullscreen ? '⤢' : '⛶'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Spiel schließen"
            className="cursor-pointer rounded border border-neutral-600 px-2 py-1 text-xs hover:bg-neutral-100 hover:text-neutral-900"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black p-2 sm:p-4">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          aria-label="Springspiel mit dem goldenen Ritter"
          className="max-h-full max-w-full cursor-pointer touch-none select-none object-contain"
        />
      </div>

      <div className="flex shrink-0 items-center justify-center gap-3 border-t border-neutral-800 bg-neutral-900 px-4 py-2 text-xs text-neutral-200">
        <button
          type="button"
          onPointerDown={() => setLanceDown(true)}
          onPointerUp={() => setLanceDown(false)}
          onPointerLeave={() => setLanceDown(false)}
          onPointerCancel={() => setLanceDown(false)}
          className="cursor-pointer rounded border border-neutral-600 px-3 py-1.5 hover:bg-neutral-800"
        >
          Lanze senken (↓)
        </button>
      </div>
    </div>
  )
}