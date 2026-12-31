import { useEffect, useRef, useState } from 'react'
import kissPainting from './assets/der-kuss.jpg'
import adelePainting from './assets/adele.jpg'
import darkUrl from './assets/adele_dunkel.jpeg'
import knightPreviewUrl from './assets/golden_knight.jpg'
import { createOrnamentMorph } from './ornamentMorph'
import { renderKlimtFlowers } from './flowerGrowth'
import { createEyeController } from './eyeTracking'
import { SpiralLayer } from './SpiralLayer'
import { createFlashlight } from './flashlight'
import GlobeStudy from './GlobeStudy'
import InteractiveRoom from './InteractiveRoom'
import InteractiveStyleCanvas from './InteractiveStyleCanvas'
import SeasonWheelStudy from './SeasonWheelStudy'
import MusicStudy from './MusicStudy'
import GoldenKnightGame from './GoldenKnightGame'
import { HandsLayer } from './HandsLayer'
import { useAdeleVoice, TalkingMouth, QuestionList } from './AdeleTalk'

type Study = 'kiss' | 'adele' | 'music' | 'globe' | 'room' | 'atelier' | 'seasons'

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

type FullscreenElement = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
}

const TABS: { id: Study; label: string }[] = [
  { id: 'kiss', label: 'Der Kuss' },
  { id: 'adele', label: 'Adele' },
  { id: 'music', label: 'Die Musik' },
  { id: 'globe', label: 'Globus' },
  { id: 'room', label: 'Raum (Vallotton)' },
  { id: 'atelier', label: 'Farbtöpfe & Leinwand' },
  { id: 'seasons', label: 'Jahreszeiten' },
]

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

function KnightPreviewPopup({
  onExpand,
  onClose,
}: {
  onExpand: () => void
  onClose: () => void
}) {
  return (
    <div
      role="dialog"
      aria-label="Der Goldene Ritter Vorschau"
      className="pointer-events-auto absolute z-30 w-44 sm:w-52"
      style={{ left: '10.5%', top: '18%' }}
    >
      <div className="rounded-[2px] border border-neutral-300/90 bg-[#f6f3ec] p-[6px] shadow-[0_14px_30px_rgba(0,0,0,0.35)]">
        <div className="relative aspect-square w-full overflow-hidden bg-neutral-100">
          <img
            src={knightPreviewUrl}
            alt="Gustav Klimt – Der Goldene Ritter"
            className="block h-full w-full object-cover"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Vorschau schließen"
            title="Schließen"
            className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/85 text-[11px] text-neutral-800 backdrop-blur-xs transition hover:bg-neutral-900 hover:text-white"
          >
            ✕
          </button>

          <button
            type="button"
            onClick={onExpand}
            aria-label="Vollbild und Spiel starten"
            title="Vollbild / Spiel starten"
            className="absolute right-1.5 bottom-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[2px] bg-white/85 text-sm text-neutral-800 backdrop-blur-xs transition hover:bg-neutral-900 hover:text-white"
          >
            ⛶
          </button>
        </div>
      </div>
    </div>
  )
}

function AdeleEyesStudy() {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [spiralSpeed, setSpiralSpeed] = useState(25)
  const [knightStage, setKnightStage] = useState<'closed' | 'preview' | 'game'>('closed')
  const [isGameFullscreen, setIsGameFullscreen] = useState(false)
  const voice = useAdeleVoice()

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<ReturnType<typeof createEyeController> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const gameStageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return
    return createFlashlight(containerRef.current, darkUrl)
  }, [])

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

  useEffect(() => {
    const doc = document as FullscreenDocument

    const handleFullscreenChange = () => {
      const activeEl = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
      const inGameFs = activeEl === gameStageRef.current
      setIsGameFullscreen(inGameFs)

      if (!inGameFs && knightStage === 'game') {
        setKnightStage('closed')
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
    }
  }, [knightStage])

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    controllerRef.current?.setPointer(
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height
    )
  }

  function handlePointerLeave() {
    controllerRef.current?.setPointer(null, null)
  }

  async function openFullscreenGame() {
    setKnightStage('game')

    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

    const el = gameStageRef.current as FullscreenElement | null
    const doc = document as FullscreenDocument
    if (!el) return

    try {
      const currentFs = document.fullscreenElement ?? doc.webkitFullscreenElement
      if (currentFs && currentFs !== el) {
        if (document.exitFullscreen) await document.exitFullscreen()
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen()
      }

      if (el.requestFullscreen) {
        await el.requestFullscreen()
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen()
      }
    } catch {
      // Fallback: Spiel bleibt als Vollbild-Overlay geöffnet
    }
  }

  async function closeGame() {
    const doc = document as FullscreenDocument
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen()
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen()
      } catch {
        // Ignorieren, falls bereits verlassen
      }
    }
    setIsGameFullscreen(false)
    setKnightStage('closed')
  }

  return (
    <>
      <main className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-8 lg:grid-cols-[1fr_360px]">
        <div
          ref={containerRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative aspect-square overflow-hidden bg-neutral-950"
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
          <HandsLayer />
          <TalkingMouth image={image} speaking={voice.speaking} onClick={voice.greet} />

          <button
            type="button"
            onClick={() => setKnightStage((prev) => (prev === 'closed' ? 'preview' : 'closed'))}
            aria-label="Ritter-Vorschau öffnen"
            className="absolute cursor-pointer"
            style={{ left: '3.75%', top: '23.8%', width: '5.65%', height: '5.9%' }}
          />

          {knightStage === 'preview' && (
            <KnightPreviewPopup
              onExpand={openFullscreenGame}
              onClose={() => setKnightStage('closed')}
            />
          )}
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
          {voice.greeted && <QuestionList spoken={voice.spoken} onAsk={voice.say} />}
        </div>
      </main>

      {knightStage === 'game' && (
        <div
          ref={gameStageRef}
          className={
            isGameFullscreen
              ? 'fixed inset-0 z-50 h-screen w-screen bg-neutral-950'
              : 'fixed inset-0 z-50 bg-neutral-950/90 p-4 sm:p-8'
          }
        >
          <GoldenKnightGame onClose={closeGame} />
        </div>
      )}
    </>
  )
}

export default function App() {
  const [study, setStudy] = useState<Study>('adele')

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
        <span className="text-sm font-semibold">Gustav Klimt · Interaktionen</span>
        <nav className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudy(tab.id)}
              className={`cursor-pointer border-b px-1 py-1 text-sm ${
                study === tab.id
                  ? 'border-neutral-900 text-neutral-900'
                  : 'border-transparent text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {study === 'kiss' && <KissStudy />}
      {study === 'adele' && <AdeleEyesStudy />}
      {study === 'music' && <MusicStudy />}
      {study === 'globe' && <GlobeStudy />}
      {study === 'room' && <InteractiveRoom />}
      {study === 'atelier' && <InteractiveStyleCanvas />}
      {study === 'seasons' && <SeasonWheelStudy />}
    </div>
  )
}