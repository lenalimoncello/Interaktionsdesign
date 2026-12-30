import { useEffect, useRef, useState } from 'react'
import kissPainting from './assets/der-kuss.jpg'
import adelePainting from './assets/adele.jpg'
import { createOrnamentMorph } from './ornamentMorph'
import { renderKlimtFlowers } from './flowerGrowth'
import { createEyeController } from './eyeTracking'
import { SpiralLayer } from './SpiralLayer'
import GlobeStudy from './GlobeStudy'
import InteractiveRoom from './InteractiveRoom'
import InteractiveStyleCanvas from './InteractiveStyleCanvas'
import SeasonWheelStudy from './SeasonWheelStudy'
import MusicStudy from './MusicStudy'


function KissStudy() {
  const [value, setValue] = useState(0)
  const [growth, setGrowth] = useState(0)
  const [wind, setWind] = useState(30)
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  const morphCanvasRef = useRef<HTMLCanvasElement>(null)
  const morphDrawRef = useRef<ReturnType<typeof createOrnamentMorph> | null>(null)
  const latestValue = useRef(value)

  const flowerCanvasRef = useRef<HTMLCanvasElement>(null)
  const latestGrowth = useRef(growth)
  const latestWind = useRef(wind)
  const latestImage = useRef(image)

  useEffect(() => {
    const ctx = morphCanvasRef.current?.getContext('2d')
    if (!image || !ctx) return
    const init = () => {
      morphDrawRef.current = createOrnamentMorph(ctx, image)
      morphDrawRef.current(latestValue.current)
    }
    if (image.complete && image.naturalWidth > 0) init()
    else image.addEventListener('load', init, { once: true })
    return () => {
      image.removeEventListener('load', init)
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      morphDrawRef.current = null
    }
  }, [image])

  useEffect(() => {
    latestValue.current = value
    morphDrawRef.current?.(value)
  }, [value])

  useEffect(() => {
    latestGrowth.current = growth
    latestWind.current = wind
    latestImage.current = image
  }, [growth, wind, image])

  useEffect(() => {
    const ctx = flowerCanvasRef.current?.getContext('2d')
    if (!ctx) return
    let frame = 0
    const render = (time: number) => {
      renderKlimtFlowers(ctx, latestImage.current, latestGrowth.current, latestWind.current, time)
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-8 lg:grid-cols-[1fr_360px]">
      <div className="relative aspect-[1280/1284] overflow-hidden">
        <img
          ref={setImage}
          src={kissPainting}
          width={1280}
          height={1284}
          alt="Der Kuss von Gustav Klimt"
          className="block h-full w-full"
        />
        <canvas
          ref={morphCanvasRef}
          width={1280}
          height={1284}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        <canvas
          ref={flowerCanvasRef}
          width={1280}
          height={1284}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      </div>

      <div className="space-y-5">
        <div>
          <label className="block text-sm font-semibold">Geometrische Balance: {value}</label>
          <input
            type="range"
            min={-100}
            max={100}
            value={value}
            onChange={(e) => setValue(e.currentTarget.valueAsNumber)}
            className="mt-2 w-full accent-neutral-900"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold">Blumen-Wachstum: {growth}%</label>
          <input
            type="range"
            min={0}
            max={100}
            value={growth}
            onChange={(e) => setGrowth(e.currentTarget.valueAsNumber)}
            className="mt-2 w-full accent-neutral-900"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold">Windstärke: {wind}%</label>
          <input
            type="range"
            min={0}
            max={100}
            value={wind}
            onChange={(e) => setWind(e.currentTarget.valueAsNumber)}
            className="mt-2 w-full accent-neutral-900"
          />
        </div>

      </div>
    </main>
  )
}

function AdeleEyesStudy() {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [spiralSpeed, setSpiralSpeed] = useState(25)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<ReturnType<typeof createEyeController> | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!image || !canvas || !ctx) return

    let frame = 0
    const init = () => {
      const w = image.naturalWidth || canvas.width
      const h = image.naturalHeight || canvas.height
      canvas.width = w
      canvas.height = h
      const controller = createEyeController(image, w, h)
      controllerRef.current = controller

      const render = (time: number) => {
        controller.updateAndRender(ctx, time)
        frame = requestAnimationFrame(render)
      }
      frame = requestAnimationFrame(render)
    }

    if (image.complete && image.naturalWidth > 0) init()
    else image.addEventListener('load', init, { once: true })

    return () => {
      cancelAnimationFrame(frame)
      image.removeEventListener('load', init)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      controllerRef.current = null
    }
  }, [image])

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = (event.clientX - rect.left) / rect.width
    const ny = (event.clientY - rect.top) / rect.height
    controllerRef.current?.setPointer(nx, ny)
  }

  function handlePointerLeave() {
    controllerRef.current?.setPointer(null, null)
  }

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-8 lg:grid-cols-[1fr_360px]">
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative aspect-square overflow-hidden"
      >
        <img
          ref={setImage}
          src={adelePainting}
          alt="Adele Bloch-Bauer I von Gustav Klimt"
          className="block h-full w-full object-cover"
        />
        <SpiralLayer image={image} speed={spiralSpeed} />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Blick &amp; Blinzeln</h2>
        <p className="text-sm leading-relaxed text-neutral-500">
          Die Augen auf dem Kleid bewegen sich minimal und blinzeln in ruhigen Abständen. Bewege den Cursor über das Bild, damit der Blick folgt.
        </p>
        <label className="block text-sm font-semibold">
          Spiralen-Tempo: {spiralSpeed}%
          <input
            type="range"
            min={0}
            max={100}
            value={spiralSpeed}
            onChange={(e) => setSpiralSpeed(e.currentTarget.valueAsNumber)}
            className="mt-2 w-full accent-neutral-900"
          />
        </label>
      </div>
    </main>
  )
}

export default function App() {
  const [study, setStudy] = useState<'kiss' | 'adele' | 'music' | 'globe' | 'room' | 'atelier' | 'seasons'>('adele')

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
        <span className="text-sm font-semibold">Gustav Klimt · Interaktionen</span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStudy('kiss')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'kiss'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Der Kuss
          </button>
          <button
            type="button"
            onClick={() => setStudy('adele')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'adele'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Adele (Augen)
          </button>
          <button
            type="button"
            onClick={() => setStudy('music')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'music'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Die Musik
          </button>
          <button
            type="button"
            onClick={() => setStudy('globe')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'globe'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Globus
          </button>
          <button
            type="button"
            onClick={() => setStudy('room')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'room'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Raum (Vallotton)
          </button>
          <button
            type="button"
            onClick={() => setStudy('atelier')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'atelier'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Farbtöpfe &amp; Leinwand
          </button>
          <button
            type="button"
            onClick={() => setStudy('seasons')}
            className={`cursor-pointer border-b px-1 py-1 text-sm ${study === 'seasons'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
          >
            Jahreszeiten
          </button>
        </div>
      </header>

      {study === 'kiss' ? (
        <KissStudy />
      ) : study === 'adele' ? (
        <AdeleEyesStudy />
      ) : study === 'globe' ? (
        <GlobeStudy />
      ) : study === 'room' ? (
        <InteractiveRoom />
      ) : study === 'atelier' ? (
        <InteractiveStyleCanvas />
      ) : study === 'music' ? (
        <MusicStudy />
      ) : (
        <SeasonWheelStudy />
      )}
    </div>
  )
}


