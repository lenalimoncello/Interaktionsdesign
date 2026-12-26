import { useEffect, useMemo, useRef, useState } from 'react'
import s02 from './assets/02-fruehling-bluete.jpeg'
import s03 from './assets/03-fruehling-sommer.jpeg'
import s05 from './assets/05-hochsommer.jpeg'
import s06 from './assets/06-sommer-herbst.jpeg'
import s08 from './assets/08-spaetherbst.jpeg'
import s09 from './assets/09-herbst-winter.jpeg'
import s11 from './assets/11-winter-schnee.jpeg'
import s12 from './assets/12-winter-fruehling.jpeg'

interface SeasonStation {
  index: number
  label: string
  season: 'Frühling' | 'Sommer' | 'Herbst' | 'Winter'
  accent: string
  image?: string
  video?: string
}

const BASE_URL = import.meta.env.BASE_URL ?? '/'

const STATIONS: SeasonStation[] = [
  {
    index: 0,
    label: 'März · Erwachen',
    season: 'Frühling',
    accent: '#8ec07c',
    video: `${BASE_URL}season-videos/01-fruehling.mp4`,
  },
  { index: 1, label: 'April · Blüte', season: 'Frühling', accent: '#a3be8c', image: s02 },
  { index: 2, label: 'Mai · Übergang', season: 'Frühling', accent: '#b8bb26', image: s03 },
  {
    index: 3,
    label: 'Juni · Fülle',
    season: 'Sommer',
    accent: '#689d6a',
    video: `${BASE_URL}season-videos/04-sommer-ueppig.mp4`,
  },
  { index: 4, label: 'Juli · Hochsommer', season: 'Sommer', accent: '#fabd2f', image: s05 },
  { index: 5, label: 'August · Reife', season: 'Sommer', accent: '#d79921', image: s06 },
  {
    index: 6,
    label: 'September · Gold',
    season: 'Herbst',
    accent: '#d65d0e',
    video: `${BASE_URL}season-videos/07-herbst-gold.mp4`,
  },
  { index: 7, label: 'Oktober · Laubfall', season: 'Herbst', accent: '#af3a03', image: s08 },
  { index: 8, label: 'November · Frost', season: 'Herbst', accent: '#9d8189', image: s09 },
  {
    index: 9,
    label: 'Dezember · Raureif',
    season: 'Winter',
    accent: '#83a598',
    video: `${BASE_URL}season-videos/10-fruehwinter.mp4`,
  },
  { index: 10, label: 'Januar · Schnee', season: 'Winter', accent: '#b8c4d0', image: s11 },
  { index: 11, label: 'Februar · Tauwetter', season: 'Winter', accent: '#98a8b8', image: s12 },
]

const STEP_ANGLE = 360 / STATIONS.length

function normalizeAngle(deg: number) {
  return ((deg % 360) + 360) % 360
}

function shortestDelta(from: number, to: number) {
  return ((to - from + 540) % 360) - 180
}

export default function SeasonWheelStudy() {
  const [angle, setAngle] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [soundOn, setSoundOn] = useState(false)

  const wheelRef = useRef<HTMLDivElement | null>(null)
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({})
  const dragStartPointerAngleRef = useRef(0)
  const dragStartWheelAngleRef = useRef(0)
  const angleRef = useRef(angle)
  const snapFrameRef = useRef<number | null>(null)

  useEffect(() => {
    angleRef.current = angle
  }, [angle])

  useEffect(() => {
    return () => {
      if (snapFrameRef.current !== null) cancelAnimationFrame(snapFrameRef.current)
    }
  }, [])

  const stopSnapAnimation = () => {
    if (snapFrameRef.current !== null) {
      cancelAnimationFrame(snapFrameRef.current)
      snapFrameRef.current = null
    }
  }

  const animateToAngle = (targetAngle: number) => {
    stopSnapAnimation()
    const start = angleRef.current
    const delta = shortestDelta(start, targetAngle)
    const duration = 360
    const startTime = performance.now()

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = normalizeAngle(start + delta * eased)
      setAngle(next)
      if (t < 1) {
        snapFrameRef.current = requestAnimationFrame(tick)
      } else {
        snapFrameRef.current = null
      }
    }

    snapFrameRef.current = requestAnimationFrame(tick)
  }

  const getPointerAngleDeg = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect()
    if (!rect) return 0
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI + 90
  }

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stopSnapAnimation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)
    dragStartPointerAngleRef.current = getPointerAngleDeg(e.clientX, e.clientY)
    dragStartWheelAngleRef.current = angleRef.current
  }

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    const currentPointerAngle = getPointerAngleDeg(e.clientX, e.clientY)
    const diff = currentPointerAngle - dragStartPointerAngleRef.current
    setAngle(normalizeAngle(dragStartWheelAngleRef.current + diff))
  }

  const handleWheelPointerUp = () => {
    if (!isDragging) return
    setIsDragging(false)
    const nearestIndex = Math.round(normalizeAngle(angleRef.current) / STEP_ANGLE) % STATIONS.length
    animateToAngle(nearestIndex * STEP_ANGLE)
  }

  const selectStation = (index: number) => {
    animateToAngle(index * STEP_ANGLE)
  }

  const { weights, activeIndex } = useMemo(() => {
    const exactIndex = normalizeAngle(angle) / STEP_ANGLE
    const baseIndex = Math.floor(exactIndex) % STATIONS.length
    const frac = exactIndex - Math.floor(exactIndex)
    const nextIndex = (baseIndex + 1) % STATIONS.length

    const list = new Array<number>(STATIONS.length).fill(0)
    list[baseIndex] = 1 - frac
    list[nextIndex] = frac

    return {
      weights: list,
      activeIndex: Math.round(exactIndex) % STATIONS.length,
    }
  }, [angle])

  const videoStations = useMemo(
    () => STATIONS.filter((s): s is SeasonStation & { video: string } => Boolean(s.video)),
    [],
  )

  const imageStations = useMemo(
    () => STATIONS.filter((s): s is SeasonStation & { image: string } => Boolean(s.image)),
    [],
  )

  const activeStation = STATIONS[activeIndex]
  const hasActiveVideo = Boolean(activeStation.video)

  // Nur sichtbare Videos abspielen, unsichtbare pausieren
  useEffect(() => {
    for (const station of videoStations) {
      const vid = videoRefs.current[station.index]
      if (!vid) continue
      const opacity = weights[station.index] ?? 0
      if (opacity > 0.01) {
        void vid.play().catch(() => {})
      } else {
        vid.pause()
      }
    }
  }, [weights, videoStations])

  // Ton sauber an das aktuell aktive Video koppeln
  useEffect(() => {
    for (const station of videoStations) {
      const vid = videoRefs.current[station.index]
      if (!vid) continue
      const isCurrentVideo = hasActiveVideo && activeStation.index === station.index
      vid.muted = !(isCurrentVideo && soundOn)
    }
  }, [activeStation.index, hasActiveVideo, soundOn, videoStations])

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-8 lg:grid-cols-[1fr_340px]">
      {/* Gemälde / Videos mit 12-Stufen-Crossfade */}
      <div className="flex flex-col gap-3">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-950 shadow-lg">
          {videoStations.map((station) => {
            const opacity = weights[station.index] ?? 0
            const isCurrentVideo = hasActiveVideo && activeStation.index === station.index
            return (
              <video
                key={station.index}
                ref={(el) => {
                  videoRefs.current[station.index] = el
                }}
                src={station.video}
                muted={!(isCurrentVideo && soundOn)}
                loop
                playsInline
                autoPlay
                preload="metadata"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={{ opacity }}
              />
            )
          })}

          {imageStations.map((station) => (
            <img
              key={station.index}
              src={station.image}
              alt={station.label}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{ opacity: weights[station.index] ?? 0 }}
            />
          ))}

          {hasActiveVideo && (
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="absolute right-3 bottom-3 flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-neutral-950/80 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-neutral-900"
            >
              <span>{soundOn ? '🔊 Ton an' : '🔇 Ton aus'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-sm text-neutral-600">
          <span>
            <strong className="text-neutral-900">{activeStation.season}</strong> · {activeStation.label}
          </span>
          <span>Station {activeStation.index + 1} / 12</span>
        </div>
      </div>

      {/* Jahreszeitenkreis: Rad & Mitte fest, nur der schwarze Cursor dreht sich */}
      <aside className="flex flex-col items-center justify-center gap-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
        <div className="text-center">
          <h2 className="text-base font-semibold text-neutral-900">Jahreszeitenkreis</h2>
          <p className="mt-1 text-xs text-neutral-500">
            Ziehe den Zeiger oder klicke auf eine der 12 Stationen.
          </p>
        </div>

        <div
          ref={wheelRef}
          onPointerDown={handleWheelPointerDown}
          onPointerMove={handleWheelPointerMove}
          onPointerUp={handleWheelPointerUp}
          onPointerCancel={handleWheelPointerUp}
          className="relative h-64 w-64 touch-none select-none rounded-full border-4 border-neutral-800 bg-white shadow-inner"
          style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
        >
          {STATIONS.map((station) => {
            const deg = station.index * STEP_ANGLE
            const isActive = station.index === activeIndex
            return (
              <button
                key={station.index}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => selectStation(station.index)}
                title={station.label}
                className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border text-[11px] font-semibold transition"
                style={{
                  transform: `rotate(${deg}deg) translateY(-102px) rotate(${-deg}deg)`,
                  backgroundColor: isActive ? '#171717' : station.accent,
                  color: isActive ? '#ffffff' : '#171717',
                  borderColor: isActive ? '#171717' : 'rgba(0,0,0,0.2)',
                }}
              >
                {station.index + 1}
              </button>
            )
          })}

          <div
            className="pointer-events-none absolute inset-0"
            style={{ transform: `rotate(${angle}deg)` }}
          >
            <div className="absolute -top-3 left-1/2 h-8 w-2 -translate-x-1/2 rounded-full bg-neutral-950 shadow" />
          </div>

          <div className="pointer-events-none absolute inset-16 flex flex-col items-center justify-center rounded-full border border-neutral-200 bg-neutral-900 text-center text-white">
            <span className="text-[10px] tracking-widest text-neutral-400 uppercase">
              {activeStation.season}
            </span>
            <span className="mt-0.5 text-sm font-semibold">{activeStation.index + 1} / 12</span>
          </div>
        </div>
      </aside>
    </main>
  )
}