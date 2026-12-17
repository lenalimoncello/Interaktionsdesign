import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Application } from '@splinetool/runtime'

const sceneUrl = `${import.meta.env.BASE_URL}parcel-globe.splinecode`
const atlasTextureUrl = `${import.meta.env.BASE_URL}parcel-earth.png`
const parcelPaper = '#e5e1d2'
const cherryRed = '#c8102e'
const sphereId = '0ca92645-f160-4d55-8041-33f033580ebc'
const cities = [
  { name: 'Tokio', country: 'Japan', lat: 35.6762, lon: 139.6503 },
  { name: 'Mexiko-Stadt', country: 'Mexiko', lat: 19.4326, lon: -99.1332 },
  { name: 'Amsterdam', country: 'Niederlande', lat: 52.3676, lon: 4.9041 },
]
const overview = { lat: 65, lon: -121, zoom: 1 }
const radians = Math.PI / 180
const rotationDelay = 3500
const rotationDegreesPerSecond = 3
type View = typeof overview
type Vector = {
  x: number; y: number; z: number
  set(x: number, y: number, z: number): Vector
  clone(): Vector
  sub(v: Vector): Vector
  project(camera: Camera): Vector
}
type Camera = {
  left: number; right: number; zoom: number
  position: Vector; up: Vector
  lookAt(v: Vector): void
  updateProjectionMatrix(): void
  updateMatrixWorld(): void
}
type SceneSphere = {
  position: Vector
  localToWorld(v: Vector): Vector
}
type SplineScene = Application & {
  _scene?: { getObjectByProperty(key: string, id: string): SceneSphere | undefined }
  stepFrame(ms: number): void
}

function angles(lat: number, lon: number) {
  const a = lat * radians
  const b = lon * radians
  return [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)]
}

function drawEarth(
  ctx: CanvasRenderingContext2D,
  texture: ImageData,
  view: View,
  width: number,
  height: number,
  radius: number,
) {
  const ratio = Math.min(1, 580 / Math.max(width, height))
  const w = Math.max(1, Math.round(width * ratio))
  const h = Math.max(1, Math.round(height * ratio))
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
    ctx.canvas.width = w
    ctx.canvas.height = h
  }
  const image = ctx.createImageData(w, h)
  const [sa, ca, sb, cb] = angles(view.lat, view.lon)
  const r = radius * ratio
  const x0 = Math.max(0, Math.floor(w / 2 - r))
  const x1 = Math.min(w, Math.ceil(w / 2 + r))
  const y0 = Math.max(0, Math.floor(h / 2 - r))
  const y1 = Math.min(h, Math.ceil(h / 2 + r))
  for (let py = y0; py < y1; py++) {
    const y = (h / 2 - py - 0.5) / r
    for (let px = x0; px < x1; px++) {
      const x = (px + 0.5 - w / 2) / r
      const depth = 1 - x * x - y * y
      if (depth <= 0) continue
      const z = Math.sqrt(depth)
      const horizontal = z * ca - y * sa
      const longitude = Math.atan2(horizontal * sb + x * cb, horizontal * cb - x * sb)
      const latitude = Math.asin(Math.max(-1, Math.min(1, z * sa + y * ca)))
      const tx = Math.min(texture.width - 1, Math.floor((0.5 + longitude / (2 * Math.PI)) * texture.width))
      const ty = Math.min(texture.height - 1, Math.floor((0.5 - latitude / Math.PI) * texture.height))
      const source = (ty * texture.width + tx) * 4
      const pixel = (py * w + px) * 4
      image.data[pixel] = texture.data[source]
      image.data[pixel + 1] = texture.data[source + 1]
      image.data[pixel + 2] = texture.data[source + 2]
      image.data[pixel + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
}

function PinIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 38" className={className} fill="none">
      <path d="m10.5 14 5.5 22" stroke={cherryRed} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="9.8" cy="11.5" r="8.7" fill={cherryRed} />
    </svg>
  )
}

export default function GlobeStudy() {
  const surface = useRef<HTMLElement>(null)
  const scene = useRef<HTMLCanvasElement>(null)
  const fallback = useRef<HTMLCanvasElement>(null)
  const pins = useRef<(HTMLButtonElement | null)[]>([])
  const cityButtons = useRef<(HTMLButtonElement | null)[]>([])
  const current = useRef<View>(overview)
  const goal = useRef<View>(overview)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [spinning, setSpinning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const spinEnabled = useRef(spinning)
  const spinAfter = useRef(0)

  useEffect(() => {
    const host = surface.current
    const canvas = scene.current
    const ctx = fallback.current?.getContext('2d')
    if (!host || !canvas || !ctx) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleMotionChange = () => {
      if (reducedMotion.matches) {
        spinEnabled.current = false
        setSpinning(false)
      }
    }
    reducedMotion.addEventListener('change', handleMotionChange)
    spinAfter.current = performance.now() + rotationDelay
    let app: SplineScene | undefined
    let globe: SceneSphere | undefined
    let camera: Camera | undefined
    let texture: ImageData | undefined
    let alive = true
    let frame = 0
    let lastTime = performance.now()
    let lastDraw = ''
    let width = host.clientWidth
    let height = host.clientHeight
    let shown = false
    const observer = new ResizeObserver(() => {
      width = host.clientWidth
      height = host.clientHeight
      if (camera) app?.setSize(width, height)
    })
    observer.observe(host)

    const image = new Image()
    image.onload = () => {
      const buffer = document.createElement('canvas')
      buffer.width = image.width
      buffer.height = image.height
      const bufferCtx = buffer.getContext('2d')
      bufferCtx?.drawImage(image, 0, 0)
      texture = bufferCtx?.getImageData(0, 0, image.width, image.height)
      if (texture && !camera) paint(performance.now())
    }
    image.src = atlasTextureUrl

    const loseContext = () => {
      camera = undefined
      globe = undefined
      shown = false
      canvas.style.visibility = 'hidden'
      lastDraw = ''
    }
    canvas.addEventListener('webglcontextlost', loseContext)
    void import('@splinetool/runtime').then(async ({ Application }) => {
      if (!alive) return
      app = new Application(canvas, { renderer: 'webgl', htmlContentMode: 'none' }) as SplineScene
      await app.load(sceneUrl)
      if (!alive) return
      const orbit = app.controls?.orbitControls
      const mesh = app._scene?.getObjectByProperty('uuid', sphereId)
      if (!orbit?.object?.isOrthographicCamera || !mesh) return
      orbit.enabled = false
      orbit.needsUpdate = false
      app.stop()
      globe = mesh
      camera = orbit.object as Camera
      app.setSize(width, height)
      app.setBackgroundColor(parcelPaper)
      paint(performance.now())
    }).catch(() => {
      if (alive) loseContext()
    })

    const paint = (time: number) => {
      const elapsed = Math.max(time - lastTime, 0)
      const weight = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 125)
      lastTime = time
      const from = current.current
      let to = goal.current
      if (
        spinEnabled.current && time >= spinAfter.current &&
        to.zoom === 1 && !drag.current && !document.hidden &&
        !pins.current.some((pin) => pin?.matches(':hover, :focus-visible'))
      ) {
        const step = rotationDegreesPerSecond * Math.min(elapsed, 50) / 1000
        to = { ...to, lon: (to.lon + step) % 360 }
        goal.current = to
      }
      const delta = ((to.lon - from.lon + 540) % 360 + 360) % 360 - 180
      const interpolate = (a: number, d: number) => a + d * (Math.abs(d) < 0.002 ? 1 : weight)
      const view = {
        lat: interpolate(from.lat, to.lat - from.lat),
        lon: interpolate(from.lon, delta),
        zoom: interpolate(from.zoom, to.zoom - from.zoom),
      }
      current.current = view
      const radius = Math.min(width * 0.40, height * 0.35, 350) * view.zoom
      const [sa, ca, sb, cb] = angles(view.lat, view.lon)
      let center: Vector | undefined
      let forward: Vector | undefined
      if (camera && globe && !document.hidden && width > 0 && radius > 0) {
        center = globe.localToWorld(globe.position.clone().set(0, 0, 0))
        forward = globe.localToWorld(globe.position.clone().set(ca * cb * 210, sa * 216, -ca * sb * 210)).sub(center)
        const north = globe.localToWorld(globe.position.clone().set(-sa * cb, ca, sa * sb)).sub(center)
        camera.position.set(center.x + forward.x * 5, center.y + forward.y * 5, center.z + forward.z * 5)
        camera.up.set(north.x, north.y, north.z)
        camera.lookAt(center)
        camera.zoom = radius * (camera.right - camera.left) / (210 * width)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        const key = `${width}/${height}/${view.lat.toFixed(3)}/${view.lon.toFixed(3)}/${view.zoom.toFixed(4)}`
        if (key !== lastDraw) {
          app?.stepFrame(0)
          lastDraw = key
        }
        if (!shown) {
          canvas.style.visibility = 'visible'
          shown = true
        }
      } else if (texture && radius > 0) {
        const key = `${width}/${height}/${view.lat.toFixed(2)}/${view.lon.toFixed(2)}/${view.zoom.toFixed(3)}`
        if (key !== lastDraw) {
          drawEarth(ctx, texture, view, width, height, radius)
          lastDraw = key
        }
      }

      for (let i = 0; i < cities.length; i++) {
        const pin = pins.current[i]
        if (!pin) continue
        const city = cities[i]
        const [sp, cp, sl, cl] = angles(city.lat, city.lon)
        const along = cp * (cl * cb + sl * sb)
        let depth = sa * sp + ca * along
        let x = width / 2 + radius * cp * (sl * cb - cl * sb)
        let y = height / 2 - radius * (ca * sp - sa * along)
        if (camera && globe && center && forward) {
          const point = globe.localToWorld(globe.position.clone().set(cp * cl * 210, sp * 216, -cp * sl * 210))
          depth = ((point.x - center.x) * forward.x + (point.y - center.y) * forward.y + (point.z - center.z) * forward.z) / (210 * 210)
          const projected = point.project(camera)
          x = (projected.x + 1) * width / 2
          y = (1 - projected.y) * height / 2
        }
        pin.hidden = depth < 0.1 || x < 24 || x > width - 24 || y < 55 || y > height - 65
        pin.style.left = `${x}px`
        pin.style.top = `${y}px`
      }
    }
    const tick = (time: number) => {
      paint(time)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      alive = false
      image.onload = null
      cancelAnimationFrame(frame)
      observer.disconnect()
      reducedMotion.removeEventListener('change', handleMotionChange)
      canvas.removeEventListener('webglcontextlost', loseContext)
      app?.dispose()
    }
  }, [])

  function select(index: number | null, fromPin = false) {
    setActive(index)
    drag.current = null
    spinAfter.current = performance.now() + rotationDelay
    goal.current = index === null ? overview : { ...cities[index], zoom: 4.5 }
    if (fromPin && index !== null) {
      cityButtons.current[index]?.focus({ preventScroll: true })
    }
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (active !== null || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, view: { ...current.current, zoom: 1 } }
  }

  function toggleRotation() {
    spinEnabled.current = !spinEnabled.current
    if (spinEnabled.current) {
      spinAfter.current = performance.now()
    }
    setSpinning(spinEnabled.current)
  }

  return (
    <section ref={surface} className="relative isolate h-[calc(100dvh-65px)] min-h-80 overflow-hidden bg-[#e5e1d2] text-[#5a1d24]">
      <canvas ref={fallback} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
      <canvas ref={scene} aria-hidden="true" className="invisible pointer-events-none absolute inset-0 block size-full" />
      <div
        aria-hidden="true"
        className={`absolute inset-0 touch-none ${active === null ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={startDrag}
        onPointerMove={(event) => {
          const start = drag.current
          if (!start) return
          goal.current = {
            ...start.view,
            lon: start.view.lon - (event.clientX - start.x) * 0.32,
            lat: Math.max(-85, Math.min(85, start.view.lat + (event.clientY - start.y) * 0.32)),
          }
        }}
        onLostPointerCapture={() => {
          drag.current = null
          spinAfter.current = performance.now() + rotationDelay
        }}
      />
      {cities.map((city, index) => (
        <button
          key={city.name}
          ref={(el) => { pins.current[index] = el }}
          type="button"
          hidden
          aria-label={`${city.name} auf dem Globus ansehen`}
          aria-pressed={active === index}
          onClick={() => select(index, true)}
          title={city.name}
          className="absolute z-10 h-11 w-11 -translate-x-1/2 -translate-y-[calc(100%-5px)] cursor-pointer rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#c8102e] [&[aria-pressed=true]>svg]:origin-bottom [&[aria-pressed=true]>svg]:scale-110"
        >
          <PinIcon className="mx-auto h-10 w-8" />
        </button>
      ))}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-6">
        <div role="status" className="rounded-xl bg-[#e5e1d2] px-4 py-2.5 ring-1 ring-[#5a1d24]/25">
          <p className="text-sm font-medium">{active === null ? 'Interaktiver Globus' : cities[active].country}</p>
          <h2 className="text-lg font-semibold">{active === null ? 'Weltansicht' : cities[active].name}</h2>
        </div>
        <div className="flex items-center gap-2">
          {active === null && (
            <button
              type="button"
              aria-label={spinning ? 'Drehung pausieren' : 'Drehung starten'}
              title={spinning ? 'Drehung pausieren' : 'Drehung starten'}
              onClick={toggleRotation}
              className="pointer-events-auto grid size-11 cursor-pointer place-items-center rounded-full bg-[#e5e1d2] ring-1 ring-[#5a1d24]/25 hover:bg-[#bfb065] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#5a1d24]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">
                {spinning ? <path d="M7 5h3v14H7zm7 0h3v14h-3z" /> : <path d="M8 5v14l11-7z" />}
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={() => select(null)}
            className="pointer-events-auto min-h-11 cursor-pointer rounded-full bg-[#e5e1d2] px-4 text-sm font-semibold ring-1 ring-[#5a1d24]/25 hover:bg-[#bfb065] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#5a1d24]"
          >
            Weltansicht
          </button>
        </div>
      </div>
      <nav aria-label="Stadt auswählen" className="absolute inset-x-0 bottom-4 z-20 mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap justify-center gap-1 rounded-3xl bg-[#e5e1d2] p-1.5 ring-1 ring-[#5a1d24]/25 sm:bottom-6">
        {cities.map((city, index) => (
          <button
            key={city.name}
            ref={(el) => { cityButtons.current[index] = el }}
            type="button"
            aria-pressed={active === index}
            onClick={() => select(index)}
            className="min-h-11 cursor-pointer rounded-full px-2.5 text-sm font-semibold hover:bg-[#bfb065] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#5a1d24] aria-pressed:bg-[#5a1d24] aria-pressed:text-[#e5e1d2] sm:px-4"
          >
            {city.name}
          </button>
        ))}
      </nav>
    </section>
  )
}