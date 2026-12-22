import { useRef, useState } from 'react'
import eingangImg from './assets/eingang.jpeg'
import raumImg from './assets/raum.jpeg'
import deckeGefaltetImg from './assets/decke-gefaltet.jpeg'
import bilderFarbigImg from './assets/bilder-farbig.jpeg'

type Scene = 'entry' | 'room'
type VideoKey = 'candle' | 'lamp'

interface RoomState {
  candle: boolean
  lamp: boolean
  blanketFolded: boolean
  paintingsColored: boolean
}

const INITIAL_ROOM_STATE: RoomState = {
  candle: false,
  lamp: false,
  blanketFolded: false,
  paintingsColored: false,
}

const VIDEO_SOURCES: Record<VideoKey, string> = {
  candle: '/room-videos/candle.webm',
  lamp: '/room-videos/lamp.webm',
}

// Weiche Ausblendung ohne sichtbare Rechteck-Kanten; Lampe leicht nach links versetzt
const VIDEO_MASK: Record<VideoKey, string> = {
  candle:
    'radial-gradient(ellipse 10% 16% at 95% 51%, #000 35%, rgba(0,0,0,0.6) 62%, transparent 100%)',
  lamp:
    'radial-gradient(ellipse 11% 14% at 59% 37%, #000 35%, rgba(0,0,0,0.6) 62%, transparent 100%)',
}

export default function InteractiveRoom() {
  const [scene, setScene] = useState<Scene>('entry')
  const [showHotspots, setShowHotspots] = useState(false)
  const [state, setState] = useState<RoomState>(INITIAL_ROOM_STATE)

  const videoRefs = useRef<Record<VideoKey, HTMLVideoElement | null>>({
    candle: null,
    lamp: null,
  })

  const resetVideo = (key: VideoKey) => {
    const el = videoRefs.current[key]
    if (!el) return
    el.pause()
    el.currentTime = 0
  }

  const toggleVideo = (key: VideoKey) => {
    const next = !state[key]
    setState((prev) => ({ ...prev, [key]: next }))
    const el = videoRefs.current[key]
    if (!el) return
    if (next) {
      el.currentTime = 0
      void el.play().catch(() => {})
    } else {
      resetVideo(key)
    }
  }

  const toggleOverlay = (key: 'blanketFolded' | 'paintingsColored') => {
    setState((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const hotspots = [
    { label: 'Kerze', left: '93.5%', top: '46%', w: '5%', h: '14%', onClick: () => toggleVideo('candle') },
    { label: 'Lampe', left: '60%', top: '33%', w: '5%', h: '12%', onClick: () => toggleVideo('lamp') },
    { label: 'Decke', left: '24%', top: '57%', w: '16.5%', h: '16%', onClick: () => toggleOverlay('blanketFolded') },
    { label: 'Bilder', left: '5%', top: '15%', w: '21%', h: '29%', onClick: () => toggleOverlay('paintingsColored') },
  ]

  const videoOrder: VideoKey[] = ['candle', 'lamp']

  const blanketClip = 'inset(54% 58% 24% 21%)'
  const paintingsClip = 'polygon(4.5% 15.5%, 26% 21.5%, 26% 43.5%, 4.5% 41.5%)'

  return (
    <main className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#141312] p-4">
      <div className="relative w-full max-w-[1100px]" style={{ aspectRatio: '4 / 3' }}>
        {scene === 'entry' ? (
          <div className="group relative h-full w-full overflow-hidden">
            <button
              type="button"
              onClick={() => setScene('room')}
              aria-label="Raum betreten"
              className="block h-full w-full cursor-pointer border-0 bg-transparent p-0"
            >
              <img
                src={eingangImg}
                alt="Eingang"
                className="block h-full w-full select-none transition-transform duration-500 group-hover:scale-[1.015]"
                style={{ objectFit: 'cover' }}
              />
            </button>

            <button
              type="button"
              onClick={() => setScene('room')}
              className="absolute bottom-7 left-1/2 flex -translate-x-1/2 cursor-pointer items-center gap-2.5 rounded-full border border-[#d6b87c]/65 bg-[#1b1611]/85 px-6 py-2.5 text-sm tracking-[0.16em] text-[#f3e5c6] uppercase shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur-sm transition-all duration-300 hover:border-[#ebd09a] hover:bg-[#2a2117]/95 hover:text-white active:scale-[0.98]"
            >
              <span>Eintreten</span>
              <span
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:translate-x-1"
              >
                →
              </span>
            </button>
          </div>
        ) : (
          <div className="relative h-full w-full overflow-hidden">
            <img
              src={raumImg}
              alt="Raum"
              className="block h-full w-full select-none"
              style={{ objectFit: 'fill' }}
            />

            <img
              src={bilderFarbigImg}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full select-none"
              style={{
                display: state.paintingsColored ? 'block' : 'none',
                objectFit: 'fill',
                clipPath: paintingsClip,
              }}
            />

            <img
              src={deckeGefaltetImg}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full select-none"
              style={{
                display: state.blanketFolded ? 'block' : 'none',
                objectFit: 'fill',
                clipPath: blanketClip,
              }}
            />

            {videoOrder.map((key) => {
              const isActive = state[key]
              return (
                <video
                  key={key}
                  ref={(el) => {
                    videoRefs.current[key] = el
                  }}
                  src={VIDEO_SOURCES[key]}
                  muted
                  playsInline
                  loop
                  preload="auto"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  style={{
                    display: isActive ? 'block' : 'none',
                    objectFit: 'fill',
                    transform: 'none',
                    WebkitMaskImage: VIDEO_MASK[key],
                    maskImage: VIDEO_MASK[key],
                  }}
                />
              )
            })}

            {hotspots.map((spot) => (
              <button
                key={spot.label}
                type="button"
                onClick={spot.onClick}
                title={spot.label}
                className="absolute cursor-pointer"
                style={{
                  left: spot.left,
                  top: spot.top,
                  width: spot.w,
                  height: spot.h,
                  background: showHotspots ? 'rgba(255,255,255,0.12)' : 'transparent',
                  border: showHotspots ? '1px dashed rgba(255,255,255,0.65)' : 'none',
                }}
              />
            ))}
          </div>
        )}

        <div className="fixed bottom-4 left-4 flex gap-2">
          {scene === 'room' && (
            <button
              type="button"
              onClick={() => {
                videoOrder.forEach((key) => resetVideo(key))
                setState(INITIAL_ROOM_STATE)
                setScene('entry')
              }}
              className="cursor-pointer rounded bg-white/90 px-3 py-1.5 text-xs font-medium text-neutral-900"
            >
              Zurück zur Tür
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className="cursor-pointer rounded bg-white/90 px-3 py-1.5 text-xs font-medium text-neutral-900"
          >
            {showHotspots ? 'Flächen ausblenden' : 'Flächen anzeigen'}
          </button>
        </div>
      </div>
    </main>
  )
}