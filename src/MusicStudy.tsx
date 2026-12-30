// src/MusicStudy.tsx
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import musicPainting from './assets/die-musik.jpeg'
import {
  KEYS,
  KlimtOperaEngine,
  perVoice,
  START_KEY,
  type HarmonySnapshot,
  type HarmonyState,
  type VoiceId,
} from './klimtOperaEngine'
import { IMAGE_H, IMAGE_W, SHAPES } from './musicShapes'

interface VoiceDef {
  id: VoiceId
  label: string
  role: string
  paths: readonly string[]
  anchor: [number, number]
  hitPad?: number // zusätzliche Treffer-Fläche in Pixeln (für dünne Formen)
}

// Koordinaten im Bild (862 x 667), Konturen siehe musicShapes.ts
const VOICES: VoiceDef[] = [
  { id: 'sphinx', label: 'Sphinx', role: 'Bass', paths: SHAPES.sphinx, anchor: [812, 290] },
  { id: 'stone', label: 'Steinmaske', role: 'Tenor', paths: SHAPES.stone, anchor: [38, 430] },
  { id: 'gold2', label: 'Goldkopf', role: 'Alt', paths: SHAPES.gold2, anchor: [520, 90] },
  { id: 'gold3', label: 'Goldscheibe', role: 'Mezzosopran', paths: SHAPES.gold3, anchor: [555, 255] },
  { id: 'horn', label: 'Horn', role: 'Instrument', paths: SHAPES.horn, anchor: [440, 36], hitPad: 14 },
  { id: 'player', label: 'Die Spielerin', role: 'Sopran', paths: SHAPES.player, anchor: [220, 120] },
]

const PITCH_MARGIN = 0.04 // Rand oben und unten, damit die äußersten Töne gut erreichbar sind
const CHORD_MS = 1400 // so lange steht ein Akkord mindestens
const KEY_MOVE = 20 // erst ab dieser seitlichen Bewegung wählt der Zeiger die Tonart

// Die ganze Bildbreite ist in gleich breite Tonarten geteilt
const keyAt = (x: number) => clamp(Math.floor((x / IMAGE_W) * KEYS.length), 0, KEYS.length - 1)

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const clamp01 = (v: number) => clamp(v, 0, 1)

// Die ganze Bildhöhe ist der Tonumfang: unten tief, oben hoch
const pitchAt = (y: number) => clamp01((1 - y / IMAGE_H - PITCH_MARGIN) / (1 - 2 * PITCH_MARGIN))

// ---- Loop-Recorder ("Komponiere dein Lied") ----

type RecKind = 'down' | 'move' | 'up' | 'lyre'
interface RecEvent {
  t: number // ms seit Schleifenbeginn
  kind: RecKind
  id?: VoiceId
  x: number
  y: number
  key?: number // Tonart, Index in KEYS
  together?: boolean // wurde im Modus "Zusammen" gespielt
  change?: boolean // durfte hier der Akkord wechseln?
}
type RecMode = 'idle' | 'armed' | 'rec' | 'overdub'
interface RecUi {
  mode: RecMode
  layers: number
  loopSec: number
  playing: boolean
  exporting: boolean
}

interface Recorder {
  mode: RecMode
  t0: number
  current: RecEvent[]
  layers: RecEvent[][]
  cursors: number[]
  held: Array<Set<VoiceId>>
  loopLen: number
  loopStart: number
  playing: boolean
  lastPhase: number
  harmony: HarmonySnapshot | null // Harmonie am Schleifenbeginn
  capture: ReturnType<KlimtOperaEngine['capture']> | null // läuft ein Download-Mitschnitt?
  tail: number // Timer für den Nachhall
}

const MIN_LOOP_MS = 1500
const MAX_LOOP_MS = 40000
const TAIL_MS = 3000

export default function MusicStudy() {
  const engineRef = useRef<KlimtOperaEngine | null>(null)
  const rootRef = useRef<HTMLElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const drags = useRef(new Map<number, { id: VoiceId; x: number; y: number; startX: number; sliding: boolean; key: number; pending: boolean }>())
  const changedAt = useRef(0)
  const hover = useRef<VoiceId | 'lyre' | null>(null)
  const pluckedAt = useRef(0)
  const lyreChord = useRef<string | null>(null)
  const lyreOn = useRef(true)
  const rec = useRef<Recorder>({
    mode: 'idle',
    t0: 0,
    current: [],
    layers: [],
    cursors: [],
    held: [],
    loopLen: 0,
    loopStart: 0,
    playing: false,
    lastPhase: 0,
    harmony: null,
    capture: null,
    tail: 0,
  })

  const [together, setTogether] = useState(true)
  const [lyreJoins, setLyreJoins] = useState(true)
  const [accompany, setAccompany] = useState(() => perVoice(() => true))
  const [harmony, setHarmony] = useState<HarmonyState>({ keyName: 'D', modeName: 'Dur', chordName: 'D' })
  const [keyIndex, setKeyIndex] = useState(START_KEY)
  const [recUi, setRecUi] = useState<RecUi>({
    mode: 'idle',
    layers: 0,
    loopSec: 0,
    playing: false,
    exporting: false,
  })

  useEffect(() => {
    const engine = new KlimtOperaEngine()
    engineRef.current = engine
    const root = rootRef.current
    if (!root) return
    const recorder = rec.current

    const live = VOICES.map((def) => ({
      def,
      lights: root.querySelectorAll<SVGGElement>(`[data-light="${def.id}"]`),
      note: root.querySelector<HTMLElement>(`[data-note="${def.id}"]`),
      dot: root.querySelector<HTMLElement>(`[data-dot="${def.id}"]`),
    }))
    const lyreLights = root.querySelectorAll<SVGGElement>('[data-light="lyre"]')

    let raf = 0
    const loop = (time: number) => {
      tickRecorder(performance.now())
      releasePending()
      accompanyWithLyre()
      for (const v of live) {
        const r = engine.getVoice(v.def.id)
        // Statt Umrissen: die Figur selbst wird heller, im Takt ihrer Stimme
        const light = r.singing
          ? Math.min(1, 0.55 + r.level * 0.6 + Math.sin(time * 0.011) * r.level * 0.12)
          : hover.current === v.def.id
            ? 0.4
            : 0
        v.lights.forEach((g) => (g.style.opacity = String(light)))

        if (v.note) v.note.textContent = r.note ?? '–'
        if (v.dot) v.dot.style.opacity = r.singing ? String(0.4 + Math.min(0.6, r.level)) : '0.15'
      }
      const lyre = Math.max(
        hover.current === 'lyre' ? 0.4 : 0,
        1 - (performance.now() - pluckedAt.current) / 900,
      )
      lyreLights.forEach((g) => (g.style.opacity = String(lyre)))
      updateRecorderDisplay(performance.now())
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(recorder.tail)
      engine.dispose()
      engineRef.current = null
    }
    // Die Hilfsfunktionen verwenden nur Refs und stabile Setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function toImage(e: { clientX: number; clientY: number }) {
    const box = svgRef.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - box.left) / box.width) * IMAGE_W,
      y: ((e.clientY - box.top) / box.height) * IMAGE_H,
    }
  }

  function syncHarmony() {
    setKeyIndex(engineRef.current?.getKey() ?? START_KEY)
    const next = engineRef.current?.getHarmony()
    if (!next) return
    setHarmony((prev) =>
      prev.keyName === next.keyName &&
      prev.modeName === next.modeName &&
      prev.chordName === next.chordName
        ? prev
        : next,
    )
  }

  // ---- Figuren spielen (live oder aus der Aufnahme) ----

  function noteDown(def: VoiceDef, p: { y: number }, key: number, choir: boolean) {
    engineRef.current?.singStart(def.id, pitchAt(p.y), key, choir)
    syncHarmony()
  }

  function noteMove(def: VoiceDef, p: { y: number }, key: number, change: boolean) {
    engineRef.current?.singMove(def.id, pitchAt(p.y), key, change)
    syncHarmony()
  }

  function noteUp(def: VoiceDef) {
    engineRef.current?.singEnd(def.id)
    syncHarmony()
  }

  function pluck() {
    engineRef.current?.pluck()
    pluckedAt.current = performance.now()
  }

  // Tonart direkt anwählen (Leiste neben dem Bild)
  function chooseKey(key: number) {
    if (rec.current.capture) return
    engineRef.current?.init()
    record({ kind: 'lyre', x: 0, y: 0, key })
    engineRef.current?.setKey(key)
    pluck()
    syncHarmony()
  }

  // Die Lyra begleitet: jeder neue Akkord wird einmal gezupft
  function accompanyWithLyre() {
    const chord = engineRef.current?.choirChord() ?? null
    const due = chord !== lyreChord.current
    lyreChord.current = chord
    if (chord !== null && lyreOn.current && due) pluck()
  }

  // ---- Recorder ----

  function syncRec() {
    const r = rec.current
    setRecUi({
      mode: r.mode,
      layers: r.layers.length,
      loopSec: r.loopLen / 1000,
      playing: r.playing,
      exporting: r.capture !== null,
    })
  }

  function loopPhase(now: number) {
    const r = rec.current
    return r.loopLen > 0 ? (now - r.loopStart) % r.loopLen : 0
  }

  function record(ev: Omit<RecEvent, 't'>) {
    const r = rec.current
    const now = performance.now()
    if (r.mode === 'armed' && (ev.kind === 'down' || ev.kind === 'lyre')) {
      r.mode = 'rec'
      r.t0 = now
      r.current = []
      r.harmony = engineRef.current?.snapshot() ?? null
      syncRec()
    }
    if (r.mode === 'rec') r.current.push({ ...ev, t: now - r.t0 })
    else if (r.mode === 'overdub') r.current.push({ ...ev, t: loopPhase(now) })
  }

  function restoreHarmony() {
    const saved = rec.current.harmony
    if (saved) engineRef.current?.restore(saved)
  }

  function startPlay() {
    const r = rec.current
    restoreHarmony()
    r.playing = true
    r.loopStart = performance.now()
    r.lastPhase = 0
    r.cursors = r.layers.map(() => 0)
    r.held = r.layers.map(() => new Set<VoiceId>())
  }

  function stopPlay() {
    const r = rec.current
    r.playing = false
    for (const held of r.held) {
      for (const id of held) engineRef.current?.singEnd(id)
      held.clear()
    }
    syncHarmony()
  }

  function startRecording() {
    const r = rec.current
    if (r.mode !== 'idle' || r.capture) return
    engineRef.current?.init()
    if (r.layers.length === 0) {
      r.mode = 'armed'
    } else {
      // neue Ebene immer vom Schleifenanfang an, damit die Harmonien stimmen
      stopPlay()
      r.mode = 'overdub'
      r.current = []
      startPlay()
    }
    syncRec()
  }

  function finishRecording() {
    const r = rec.current
    const now = performance.now()
    const releaseAll = (t: number) => {
      for (const [, d] of drags.current) r.current.push({ t, kind: 'up', id: d.id, x: d.x, y: d.y })
    }
    if (r.mode === 'armed') {
      r.mode = 'idle'
    } else if (r.mode === 'rec') {
      const len = clamp(now - r.t0, MIN_LOOP_MS, MAX_LOOP_MS)
      releaseAll(len)
      r.loopLen = len
      r.layers.push(r.current.map((e) => ({ ...e, t: Math.min(e.t, len) })))
      r.current = []
      r.mode = 'idle'
      startPlay()
    } else if (r.mode === 'overdub') {
      const phase = loopPhase(now)
      releaseAll(phase)
      if (r.current.length > 0) {
        const layer = [...r.current].sort((a, b) => a.t - b.t)
        const next = layer.findIndex((e) => e.t > phase)
        r.layers.push(layer)
        r.cursors.push(next === -1 ? layer.length : next)
        r.held.push(new Set<VoiceId>())
      }
      r.current = []
      r.mode = 'idle'
    }
    syncRec()
  }

  function togglePlay() {
    const r = rec.current
    if (r.layers.length === 0 || r.mode !== 'idle' || r.capture) return
    if (r.playing) stopPlay()
    else startPlay()
    syncRec()
  }

  function clearSong() {
    const r = rec.current
    stopPlay()
    r.layers = []
    r.cursors = []
    r.held = []
    r.current = []
    r.loopLen = 0
    r.harmony = null
    r.mode = 'idle'
    syncRec()
  }

  // ---- Download: ein Durchlauf der Schleife wird als Audio mitgeschnitten ----

  function download() {
    const r = rec.current
    const engine = engineRef.current
    if (!engine || r.layers.length === 0 || r.mode !== 'idle' || r.capture) return
    stopPlay()
    r.capture = engine.capture()
    startPlay()
    syncRec()
  }

  async function saveCapture() {
    const r = rec.current
    const engine = engineRef.current
    if (!r.capture || !engine) return
    try {
      const wav = await engine.toWav(await r.capture.stop())
      const link = document.createElement('a')
      link.href = URL.createObjectURL(wav)
      link.download = 'klimt-die-musik.wav'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } finally {
      r.capture = null
      syncRec()
    }
  }

  function applyEvent(ev: RecEvent, layer: number) {
    if (ev.kind === 'lyre') {
      if (ev.key !== undefined) engineRef.current?.setKey(ev.key)
      pluck()
      syncHarmony()
      return
    }
    const def = VOICES.find((v) => v.id === ev.id)
    if (!def) return
    const held = rec.current.held[layer]
    if (ev.kind === 'down') {
      noteDown(def, ev, ev.key ?? START_KEY, ev.together === true)
      held?.add(def.id)
    } else if (ev.kind === 'move') {
      noteMove(def, ev, ev.key ?? START_KEY, ev.change === true)
    } else {
      noteUp(def)
      held?.delete(def.id)
    }
  }

  function tickRecorder(now: number) {
    const r = rec.current
    if (!r.playing || r.loopLen <= 0) return

    // Beim Download genau ein Durchlauf, danach den Nachhall ausklingen lassen
    if (r.capture && now - r.loopStart >= r.loopLen) {
      r.layers.forEach((layer, li) => {
        for (const ev of layer.slice(r.cursors[li])) applyEvent(ev, li)
      })
      stopPlay()
      r.tail = window.setTimeout(() => void saveCapture(), TAIL_MS)
      return
    }

    const phase = (now - r.loopStart) % r.loopLen
    const wrapped = phase < r.lastPhase

    if (wrapped) {
      if (r.mode === 'overdub') {
        // gehaltene Töne über die Schleifengrenze hinweg weiterführen
        for (const [, d] of drags.current) {
          r.current.push({ t: r.loopLen, kind: 'up', id: d.id, x: d.x, y: d.y })
          r.current.push({ t: 0, kind: 'down', id: d.id, x: d.x, y: d.y, key: d.key, together })
        }
      }
      r.layers.forEach((layer, li) => {
        for (const ev of layer.slice(r.cursors[li])) applyEvent(ev, li)
        r.held[li]?.forEach((id) => engineRef.current?.singEnd(id))
        r.held[li]?.clear()
        r.cursors[li] = 0
      })
      restoreHarmony()
    }

    r.layers.forEach((layer, li) => {
      let cursor = r.cursors[li] ?? 0
      while (cursor < layer.length && layer[cursor]!.t <= phase) applyEvent(layer[cursor++]!, li)
      r.cursors[li] = cursor
    })
    r.lastPhase = phase
  }

  function updateRecorderDisplay(now: number) {
    const r = rec.current
    const bar = progressRef.current
    const label = timeRef.current
    if (!bar || !label) return
    if (r.mode === 'rec') {
      label.textContent = `Aufnahme ${((now - r.t0) / 1000).toFixed(1)} s`
      bar.style.width = `${Math.min(100, ((now - r.t0) / MAX_LOOP_MS) * 100)}%`
    } else if (r.playing && r.loopLen > 0) {
      const phase = loopPhase(now)
      const name = r.capture ? 'Download' : r.mode === 'overdub' ? 'Neue Ebene' : 'Schleife'
      label.textContent = `${name} ${(phase / 1000).toFixed(1)} / ${(r.loopLen / 1000).toFixed(1)} s`
      bar.style.width = `${(phase / r.loopLen) * 100}%`
    } else {
      label.textContent = r.capture ? 'Nachhall …' : ''
      bar.style.width = '0%'
    }
  }

  // ---- Zeiger-Events ----

  function voiceDown(def: VoiceDef, e: ReactPointerEvent<SVGPathElement>) {
    if (!engineRef.current || rec.current.capture) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toImage(e)
    engineRef.current.init()
    const key = engineRef.current.getKey()
    drags.current.set(e.pointerId, { id: def.id, ...p, startX: p.x, sliding: false, key, pending: false })
    changedAt.current = performance.now()
    record({ kind: 'down', id: def.id, ...p, key, together })
    noteDown(def, p, key, together)
  }

  // Bewegung weitergeben; Akkord und Tonart wechseln höchstens alle CHORD_MS
  function sendMove(pointerId: number) {
    const d = drags.current.get(pointerId)
    const def = VOICES.find((v) => v.id === d?.id)
    if (!d || !def) return
    const now = performance.now()
    const change = now - changedAt.current >= CHORD_MS
    if (change) changedAt.current = now
    d.pending = !change
    record({ kind: 'move', id: d.id, x: d.x, y: d.y, key: d.key, change })
    noteMove(def, d, d.key, change)
  }

  // Zurückgehaltene Wechsel nachholen, auch wenn der Zeiger stillhält
  function releasePending() {
    if (performance.now() - changedAt.current < CHORD_MS) return
    for (const [pointerId, d] of drags.current) if (d.pending) sendMove(pointerId)
  }

  function voiceMove(def: VoiceDef, e: ReactPointerEvent<SVGPathElement>) {
    const d = drags.current.get(e.pointerId)
    if (!d || d.id !== def.id) return
    const p = toImage(e)
    d.x = p.x
    d.y = p.y
    if (Math.abs(p.x - d.startX) > KEY_MOVE) d.sliding = true
    if (d.sliding) d.key = keyAt(p.x)
    sendMove(e.pointerId)
  }

  function voiceUp(def: VoiceDef, e: ReactPointerEvent<SVGPathElement>) {
    const d = drags.current.get(e.pointerId)
    if (!d || d.id !== def.id) return
    drags.current.delete(e.pointerId)
    record({ kind: 'up', id: def.id, x: d.x, y: d.y })
    noteUp(def)
  }

  function lyreDown(e: ReactPointerEvent<SVGPathElement>) {
    if (rec.current.capture) return
    engineRef.current?.init()
    record({ kind: 'lyre', ...toImage(e) })
    pluck()
  }

  function toggleAccompany(id: VoiceId) {
    const next = !accompany[id]
    setAccompany((prev) => ({ ...prev, [id]: next }))
    engineRef.current?.setAccompany(id, next)
  }

  const handlers = (def: VoiceDef) => ({
    onPointerDown: (e: ReactPointerEvent<SVGPathElement>) => voiceDown(def, e),
    onPointerMove: (e: ReactPointerEvent<SVGPathElement>) => voiceMove(def, e),
    onPointerUp: (e: ReactPointerEvent<SVGPathElement>) => voiceUp(def, e),
    onPointerCancel: (e: ReactPointerEvent<SVGPathElement>) => voiceUp(def, e),
    onPointerEnter: () => (hover.current = def.id),
    onPointerLeave: () => (hover.current = null),
  })

  const recStatus = recUi.exporting
    ? 'Deine Aufnahme wird einmal abgespielt und dabei gespeichert. Lass den Tab offen.'
    : recUi.mode === 'armed'
      ? 'Spiele deinen ersten Ton, dann startet die Aufnahme.'
      : recUi.mode === 'rec'
        ? 'Aufnahme läuft. Klicke auf "Fertig", wenn die Schleife lang genug ist.'
        : recUi.mode === 'overdub'
          ? 'Neue Ebene läuft mit. Spiele eine weitere Stimme dazu.'
          : recUi.layers > 0
            ? `${recUi.layers} ${recUi.layers === 1 ? 'Ebene' : 'Ebenen'} in einer Schleife von ${recUi.loopSec.toFixed(1)} s.`
            : 'Nimm auf, was du spielst, und baue daraus einen Chor.'

  const btn =
    'cursor-pointer rounded-md border px-2 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40'

  // Weiches Licht in der Form der Figur, ohne sichtbare Kante
  const lightLayer = (blend: 'soft-light' | 'screen', strength: number) => (
    <svg
      viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ mixBlendMode: blend, opacity: strength }}
    >
      {[...VOICES, { id: 'lyre', paths: SHAPES.lyre }].map((def) => (
        <g key={def.id} data-light={def.id} style={{ opacity: 0 }}>
          {def.paths.map((d, i) => (
            <path key={i} d={d} fill="#fff3cf" style={{ filter: 'blur(3px)' }} />
          ))}
        </g>
      ))}
    </svg>
  )

  return (
    <main ref={rootRef} className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-8 lg:grid-cols-[1fr_320px]">
      <div className="self-start">
      <div
        className="relative isolate w-full select-none overflow-hidden bg-neutral-900"
        style={{ aspectRatio: `${IMAGE_W} / ${IMAGE_H}` }}
      >
        <img
          src={musicPainting}
          alt="Die Musik I von Gustav Klimt"
          draggable={false}
          className="absolute inset-0 block h-full w-full object-fill"
        />
        {lightLayer('soft-light', 1)}
        {lightLayer('screen', 0.16)}

        {/* unsichtbare Trefferflächen */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`}
          aria-label="Singende Figuren im Gemälde"
          className="absolute inset-0 h-full w-full touch-none"
        >
          {SHAPES.lyre.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="transparent"
              role="button"
              aria-label="Lyra: aktuellen Akkord zupfen"
              onPointerDown={lyreDown}
              onPointerEnter={() => (hover.current = 'lyre')}
              onPointerLeave={() => (hover.current = null)}
              className="cursor-pointer"
            />
          ))}
          {VOICES.map((def) => (
            <g key={def.id}>
              {def.paths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="transparent"
                  stroke="transparent"
                  strokeWidth={def.hitPad ?? 0}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  role="button"
                  aria-label={`${def.label} (${def.role}): ziehen zum Singen`}
                  {...handlers(def)}
                  className="cursor-grab active:cursor-grabbing"
                />
              ))}
            </g>
          ))}
        </svg>
      </div>

        <div className="mt-1.5 grid grid-cols-7 gap-px" role="group" aria-label="Tonart, von dunkel nach hell">
          {KEYS.map((k, i) => (
            <button
              key={k.mode}
              type="button"
              aria-pressed={keyIndex === i}
              onClick={() => chooseKey(i)}
              className={`cursor-pointer overflow-hidden rounded border py-1 text-[10px] leading-tight sm:text-xs ${keyIndex === i ? 'border-amber-500 bg-amber-100 font-semibold' : 'border-neutral-300 text-neutral-600 hover:border-neutral-900'}`}
            >
              <span className="block">{k.root}</span>
              <span className="block truncate">{k.mode}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-base font-semibold">Die Musik I · Opern-Chor</h2>
        <p className="text-sm leading-relaxed text-neutral-500">
          Halte eine Figur gedrückt und ziehe: nach oben singt sie höher. Seitlich über das ganze Bild wechselst
          du durch die Kirchentonarten, links dunkel, rechts hell. Die Lyra zupft den Akkord dazu.
        </p>

        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Spielweise">
          {([false, true] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={together === value}
              onClick={() => setTogether(value)}
              className={`${btn} ${together === value ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 text-neutral-600 hover:border-neutral-900'}`}
            >
              {value ? 'Zusammen' : 'Einzeln'}
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-neutral-200 p-3 text-sm leading-relaxed">
          Tonart <span className="font-semibold">{harmony.keyName} {harmony.modeName}</span>
          <br />
          Akkord <span className="font-semibold">{harmony.chordName}</span>
        </div>

        <ul className="space-y-1.5">
          {[...VOICES].reverse().map((def) => {
            const active = together && accompany[def.id]
            return (
              <li key={def.id}>
                <button
                  type="button"
                  onClick={() => toggleAccompany(def.id)}
                  disabled={!together}
                  aria-pressed={accompany[def.id]}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors disabled:cursor-default ${
                    active ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 text-neutral-500'
                  }`}
                >
                  <span data-dot={def.id} className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" style={{ opacity: 0.15 }} />
                  <span className="flex-1">
                    {def.label}
                    <span className="ml-1.5 opacity-60">{def.role}</span>
                  </span>
                  <span data-note={def.id} className="w-9 text-right font-mono text-xs opacity-80">
                    –
                  </span>
                </button>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => {
                lyreOn.current = !lyreJoins
                setLyreJoins(!lyreJoins)
              }}
              disabled={!together}
              aria-pressed={lyreJoins}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors disabled:cursor-default ${
                together && lyreJoins ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 text-neutral-500'
              }`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400 opacity-15" />
              <span className="flex-1">
                Lyra<span className="ml-1.5 opacity-60">Instrument</span>
              </span>
            </button>
          </li>
        </ul>
        <p className="text-xs text-neutral-400">
          {together ? 'Klicke auf eine Stimme, um festzulegen, ob sie mitsingt.' : 'Nur die Figur, die du berührst, klingt.'}
        </p>

        <section className="space-y-2.5 rounded-lg border border-neutral-200 p-3">
          <h3 className="text-sm font-semibold">Komponiere dein Lied</h3>
          <p className="text-xs leading-relaxed text-neutral-500">{recStatus}</p>
          <div className="h-1 overflow-hidden rounded-full bg-neutral-200">
            <div ref={progressRef} className="h-full bg-amber-500" style={{ width: '0%' }} />
          </div>
          <span ref={timeRef} className="block h-4 font-mono text-xs text-neutral-500" />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={startRecording}
              disabled={recUi.mode !== 'idle' || recUi.exporting}
              className={`${btn} border-red-700 text-red-700 hover:bg-red-700 hover:text-white`}
            >
              ● {recUi.layers > 0 ? 'Neue Ebene' : 'Aufnehmen'}
            </button>
            <button
              type="button"
              onClick={finishRecording}
              disabled={recUi.mode === 'idle'}
              className={`${btn} border-neutral-900 hover:bg-neutral-900 hover:text-white`}
            >
              ■ Fertig
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={recUi.layers === 0 || recUi.mode !== 'idle' || recUi.exporting}
              className={`${btn} border-neutral-900 hover:bg-neutral-900 hover:text-white`}
            >
              {recUi.playing ? '❚❚ Pause' : '▶ Abspielen'}
            </button>
            <button
              type="button"
              onClick={clearSong}
              disabled={(recUi.layers === 0 && recUi.mode === 'idle') || recUi.exporting}
              className={`${btn} border-neutral-300 text-neutral-600 hover:border-neutral-900`}
            >
              Löschen
            </button>
            <button
              type="button"
              onClick={download}
              disabled={recUi.layers === 0 || recUi.mode !== 'idle' || recUi.exporting}
              className={`${btn} col-span-2 border-neutral-900 hover:bg-neutral-900 hover:text-white`}
            >
              ↓ Herunterladen (WAV)
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}