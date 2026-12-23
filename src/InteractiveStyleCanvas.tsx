import { useEffect, useRef, useState } from 'react'
import originalImg from './assets/original.jpeg'
import monetImg from './assets/claudemonet.jpeg'
import klimtImg from './assets/gustavklimt.jpeg'
import vangoghImg from './assets/vincentvangogh.jpeg'
import ernstImg from './assets/maxernst.jpeg'
import kahloImg from './assets/fridakahlo.jpeg'

type StyleId = 'monet' | 'klimt' | 'vangogh' | 'ernst' | 'kahlo'
type ToolMode = 'brush' | 'eraser'

interface StyleConfig {
  id: StyleId
  artist: string
  movement: string
  potLabel: string
  potColor: string
  potHighlight: string
  potShadow: string
  borderColor: string
  image: string
  speechText: string
}

const STYLES: StyleConfig[] = [
  {
    id: 'monet',
    artist: 'Claude Monet',
    movement: 'Impressionismus',
    potLabel: 'Blau',
    potColor: '#2b6cb0',
    potHighlight: '#63b3ed',
    potShadow: '#1a365d',
    borderColor: '#90cdf4',
    image: monetImg,
    speechText:
      'Claude Monet – Impressionismus. Das Bild ist vollständig in flirrendes, atmosphärisches Licht aufgelöst. Typisch für Monet: kurze, sichtbare, nebeneinandergesetzte Farbtupfer, weich fließende Wasseroberflächen mit schimmernden Lichtreflexen, tief hängende Weidenzweige und die Abwesenheit harter Konturen – ganz im Stil seiner Werke aus Schiwerni und Argenteuil.',
  },
  {
    id: 'klimt',
    artist: 'Gustav Klimt',
    movement: 'Wiener Jugendstil / Goldene Phase',
    potLabel: 'Gelb',
    potColor: '#d69e2e',
    potHighlight: '#f6e05e',
    potShadow: '#744210',
    borderColor: '#f6e05e',
    image: klimtImg,
    speechText:
      'Gustav Klimt – Wiener Jugendstil und Goldene Phase. Unverkennbar Klimt: Prunkvolles Blattgold, Mosaikmuster, kunstvolle Spiralen, geometrische Ornamente und Auge-Motive bedecken die gesamte Leinwand. Die Badenden tragen prachtvoll ornamentierte Gewänder, das Wasser fließt in golddurchwirkten Jugendstil-Wellen und das Ufer ist ein funkelndes Juwelenmosaik.',
  },
  {
    id: 'vangogh',
    artist: 'Vincent van Gogh',
    movement: 'Post-Impressionismus',
    potLabel: 'Weiß',
    potColor: '#edf2f7',
    potHighlight: '#ffffff',
    potShadow: '#a0aec0',
    borderColor: '#e2e8f0',
    image: vangoghImg,
    speechText:
      'Vincent van Gogh – Post-Impressionismus. Die typische, leidenschaftliche Dynamik von Van Gogh: dicke, plastische Impasto-Pinselstriche, wirbelnde und wellenförmige Rhythmen im Wasser, kräftige Konturen und hochemotionale, leuchtende Komplementärfarben wie tiefes Kobaltblau, intensives Gelb und feuriges Rot, ganz im Stil der Gemälde aus Arles und Saint-Rémy.',
  },
  {
    id: 'ernst',
    artist: 'Max Ernst',
    movement: 'Surrealismus',
    potLabel: 'Schwarz',
    potColor: '#2d3748',
    potHighlight: '#4a5568',
    potShadow: '#0d1117',
    borderColor: '#718096',
    image: ernstImg,
    speechText:
      'Max Ernst – Surrealismus. Ein unheimliches, fantastisches Traumbild im unverkennbaren Max-Ernst-Stil: Versteinerte, korallenartige und biometrische Texturen, Frottage und Dekalkomanie, Vogelmasken und hybride Wesen, versteinerte Naturformationen und eine urzeitliche, mysteriöse Atmosphäre in düsteren, erdigen und mineralischen Tönen.',
  },
  {
    id: 'kahlo',
    artist: 'Frida Kahlo',
    movement: 'Mexikanischer Symbolismus',
    potLabel: 'Rot',
    potColor: '#c53030',
    potHighlight: '#fc8181',
    potShadow: '#742a2a',
    borderColor: '#feb2b2',
    image: kahloImg,
    speechText:
      'Frida Kahlo – Mexikanischer Symbolismus und Retablo-Stil. Unverwechselbar Kahlo: Frida selbst blickt uns mit ihren markanten Zügen, Blumen im Haar und traditionell mexikanisch besticktem Gewand direkt an. Umrahmt von üppiger tropischer Flora, Bananenstauden, Kakteen und Hibiskus sowie symbolischen Elementen wie Wurzeln und Dornenranken im Wasser, vollendet durch das typische Schriftbanner im Stil mexikanischer Votivbilder.',
  },
]

const STYLE_MAP: Record<StyleId, StyleConfig> = {
  monet: STYLES[0],
  klimt: STYLES[1],
  vangogh: STYLES[2],
  ernst: STYLES[3],
  kahlo: STYLES[4],
}

const CANVAS_WIDTH = 1000
const CANVAS_HEIGHT = 750
const LENS_SIZE = 190
const LENS_ZOOM = 2.2

function PaintPotIcon({
  color,
  highlight,
  shadow,
  selected,
}: {
  color: string
  highlight: string
  shadow: string
  selected?: boolean
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`h-14 w-14 shrink-0 transition-transform duration-200 ${
        selected ? 'scale-110 drop-shadow-[0_4px_12px_rgba(243,229,198,0.45)]' : ''
      }`}
      aria-hidden="true"
    >
      {/* Bügel / Henkel */}
      <path
        d="M12 24 C12 6, 52 6, 52 24"
        fill="none"
        stroke="#b8bec4"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Topf-Körper (Metall-Eimer) */}
      <path
        d="M13 24 L17 54 C17 58, 47 58, 47 54 L51 24 Z"
        fill="url(#potMetal)"
        stroke="#6c7278"
        strokeWidth="1.5"
      />
      {/* Farbstreifen / Etikett */}
      <path
        d="M15.2 35 L48.8 35 L47.6 46 L16.4 46 Z"
        fill={color}
        opacity="0.92"
      />
      {/* Tropfen über den Rand */}
      <path
        d="M21 24 C21 31, 24 33, 24 36 C24 38, 27 38, 27 35 C27 31, 26 28, 26 24 Z"
        fill={color}
      />
      <path
        d="M39 24 C39 29, 41 31, 41 33 C41 34.5, 43 34.5, 43 32 C43 29, 43 27, 43 24 Z"
        fill={shadow}
      />
      {/* Oberer Metallrand */}
      <ellipse
        cx="32"
        cy="23"
        rx="19.5"
        ry="6.5"
        fill="#d1d5db"
        stroke="#6c7278"
        strokeWidth="1.5"
      />
      {/* Farbe im Topf */}
      <ellipse cx="32" cy="23" rx="16.5" ry="4.8" fill={color} />
      {/* Glanzpunkt auf der Farbe */}
      <ellipse cx="27" cy="22" rx="6" ry="1.6" fill={highlight} opacity="0.65" />
      <defs>
        <linearGradient id="potMetal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9ca3af" />
          <stop offset="35%" stopColor="#f3f4f6" />
          <stop offset="70%" stopColor="#d1d5db" />
          <stop offset="100%" stopColor="#6b7280" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function BrushIcon({ color, className = 'h-7 w-7' }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Holzstiel */}
      <path
        d="M42 6 C46 2, 54 4, 58 8 C62 12, 60 18, 55 22 L31 44 L20 33 Z"
        fill="#b7793f"
        stroke="#5c3615"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Lichtreflex auf dem Stiel */}
      <path
        d="M49 11 L29 31"
        stroke="#e5b583"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Metallzwinge */}
      <path
        d="M20 33 L31 44 L26 49 L15 38 Z"
        fill="#cbd5e0"
        stroke="#4a5568"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Pinselborsten (farbig nach gewähltem Topf) */}
      <path
        d="M15 38 L26 49 C22 55, 13 59, 6 58 C5 51, 9 43, 15 38 Z"
        fill={color}
        stroke="#1a202c"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Borsten-Glanz */}
      <path
        d="M14 45 L10 53"
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  )
}

function EraserIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Rosafarbene Hälfte */}
      <path
        d="M26 12 L52 38 C55 41, 55 46, 52 49 L41 60 L15 34 Z"
        fill="#f687b3"
        stroke="#702459"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Blaue Hälfte */}
      <path
        d="M15 34 L41 60 L22 60 C18 60, 14 58, 11 55 L7 51 C4 48, 4 43, 7 40 L15 34 Z"
        fill="#4299e1"
        stroke="#1a365d"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Weiße Banderole */}
      <path
        d="M19 26 L45 52 L39 58 L13 32 Z"
        fill="#f7fafc"
        stroke="#4a5568"
        strokeWidth="1.5"
      />
    </svg>
  )
}

function LoupeIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Holz-/Messing-Griff */}
      <path
        d="M39 39 L56 56"
        stroke="#8b5a2b"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M39 39 L44 44"
        stroke="#d6b87c"
        strokeWidth="8.5"
        strokeLinecap="butt"
      />
      {/* Glaslinse */}
      <circle
        cx="27"
        cy="27"
        r="17"
        fill="rgba(190, 235, 255, 0.35)"
        stroke="#d6b87c"
        strokeWidth="4.5"
      />
      {/* Lichtreflex auf dem Glas */}
      <path
        d="M18 22 A11 11 0 0 1 28 15"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  )
}

function pickBestGermanVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? []
  const german = voices.filter((v) => v.lang.toLowerCase().startsWith('de'))
  if (german.length === 0) return null

  const preferredKeywords = [
    'natural',
    'neural',
    'online',
    'premium',
    'enhanced',
    'google deutsch',
    'katja',
    'conrad',
    'anna',
    'petra',
    'helena',
    'yannick',
    'seraphina',
    'florian',
  ]

  for (const kw of preferredKeywords) {
    const match = german.find((v) => v.name.toLowerCase().includes(kw))
    if (match) return match
  }

  return german.find((v) => v.lang === 'de-DE') ?? german[0]
}

export default function InteractiveStyleCanvas() {
  const [selectedStyle, setSelectedStyle] = useState<StyleId>('monet')
  const [lastSpeechStyle, setLastSpeechStyle] = useState<StyleId>('monet')
  const [tool, setTool] = useState<ToolMode>('brush')
  const [brushSize, setBrushSize] = useState(56)
  const [loupeEnabled, setLoupeEnabled] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [compositeVersion, setCompositeVersion] = useState(0)
  const [activeVoiceName, setActiveVoiceName] = useState<string>('')

  const [pointer, setPointer] = useState<{
    x: number
    y: number
    visible: boolean
  }>({ x: 0, y: 0, visible: false })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDrawingRef = useRef(false)
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)

  const maskRefs = useRef<Record<StyleId, HTMLCanvasElement | null>>({
    monet: null,
    klimt: null,
    vangogh: null,
    ernst: null,
    kahlo: null,
  })

  const loadedImagesRef = useRef<{
    base: HTMLImageElement | null
    styles: Partial<Record<StyleId, HTMLImageElement>>
  }>({
    base: null,
    styles: {},
  })

  const rebuildComposite = () => {
    const out = compositeCanvasRef.current
    if (!out) return
    const ctx = out.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

    if (loadedImagesRef.current.base) {
      ctx.drawImage(loadedImagesRef.current.base, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
    }

    for (const cfg of STYLES) {
      const mask = maskRefs.current[cfg.id]
      const styleImg = loadedImagesRef.current.styles[cfg.id]
      if (!mask || !styleImg) continue

      const temp = document.createElement('canvas')
      temp.width = CANVAS_WIDTH
      temp.height = CANVAS_HEIGHT
      const tctx = temp.getContext('2d')
      if (!tctx) continue

      tctx.drawImage(styleImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
      tctx.globalCompositeOperation = 'destination-in'
      tctx.drawImage(mask, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

      ctx.drawImage(temp, 0, 0)
    }

    setCompositeVersion((v) => v + 1)
  }

  useEffect(() => {
    const updateVoice = () => {
      const v = pickBestGermanVoice()
      if (v) setActiveVoiceName(v.name)
    }
    updateVoice()
    window.speechSynthesis?.addEventListener?.('voiceschanged', updateVoice)

    for (const cfg of STYLES) {
      const c = document.createElement('canvas')
      c.width = CANVAS_WIDTH
      c.height = CANVAS_HEIGHT
      maskRefs.current[cfg.id] = c
    }

    const baseImg = new Image()
    baseImg.src = originalImg
    baseImg.onload = () => {
      loadedImagesRef.current.base = baseImg
      rebuildComposite()
    }

    for (const cfg of STYLES) {
      const img = new Image()
      img.src = cfg.image
      img.onload = () => {
        loadedImagesRef.current.styles[cfg.id] = img
        rebuildComposite()
      }
    }

    return () => {
      window.speechSynthesis?.removeEventListener?.('voiceschanged', updateVoice)
      window.speechSynthesis?.cancel()
    }
  }, [])

  const stopSpeech = () => {
    window.speechSynthesis?.cancel()
    setIsSpeaking(false)
  }

  const toggleSpeech = () => {
    if (!('speechSynthesis' in window)) return

    if (isSpeaking) {
      stopSpeech()
      return
    }

    window.speechSynthesis.cancel()
    const cfg = STYLE_MAP[lastSpeechStyle]
    const utterance = new SpeechSynthesisUtterance(cfg.speechText)
    utterance.lang = 'de-DE'
    const bestVoice = pickBestGermanVoice()
    if (bestVoice) {
      utterance.voice = bestVoice
      setActiveVoiceName(bestVoice.name)
    }
    utterance.rate = 0.96
    utterance.pitch = 1.0
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)
    setIsSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }

  const selectPaintPot = (styleId: StyleId) => {
    setSelectedStyle(styleId)
    setLastSpeechStyle(styleId)
    setTool('brush')
  }

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0, localX: 0, localY: 0 }
    const localX = Math.max(0, Math.min(rect.width, clientX - rect.left))
    const localY = Math.max(0, Math.min(rect.height, clientY - rect.top))
    return {
      x: (localX / rect.width) * CANVAS_WIDTH,
      y: (localY / rect.height) * CANVAS_HEIGHT,
      localX,
      localY,
    }
  }

  const applyStrokeSegment = (
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    const strokeOnMask = (canvas: HTMLCanvasElement | null, mode: GlobalCompositeOperation) => {
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.save()
      ctx.globalCompositeOperation = mode
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = brushSize
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
      ctx.restore()
    }

    if (tool === 'eraser') {
      for (const cfg of STYLES) {
        strokeOnMask(maskRefs.current[cfg.id], 'destination-out')
      }
    } else {
      for (const cfg of STYLES) {
        if (cfg.id !== selectedStyle) {
          strokeOnMask(maskRefs.current[cfg.id], 'destination-out')
        }
      }
      strokeOnMask(maskRefs.current[selectedStyle], 'source-over')
    }

    rebuildComposite()
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = getCanvasCoords(e.clientX, e.clientY)
    isDrawingRef.current = true
    lastPointRef.current = { x: pt.x, y: pt.y }
    setPointer({ x: pt.localX, y: pt.localY, visible: true })
    applyStrokeSegment({ x: pt.x - 0.01, y: pt.y - 0.01 }, { x: pt.x, y: pt.y })
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getCanvasCoords(e.clientX, e.clientY)
    setPointer({ x: pt.localX, y: pt.localY, visible: true })
    if (!isDrawingRef.current || !lastPointRef.current) return
    applyStrokeSegment(lastPointRef.current, { x: pt.x, y: pt.y })
    lastPointRef.current = { x: pt.x, y: pt.y }
  }

  const stopDrawing = () => {
    isDrawingRef.current = false
    lastPointRef.current = null
  }

  const activeStyle = STYLE_MAP[selectedStyle]
  const speechStyle = STYLE_MAP[lastSpeechStyle]

  return (
    <section className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 p-4 text-[#f5f2eb]">
      {/* Obere Werkzeugleiste mit echten Icons */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1d1b19] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTool('brush')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-medium transition ${
              tool === 'brush'
                ? 'border-[#e6c88a] bg-[#2e261c] text-[#f7ebd2]'
                : 'border-white/15 bg-transparent text-neutral-300 hover:bg-white/5'
            }`}
          >
            <BrushIcon color={activeStyle.potColor} className="h-6 w-6" />
            <span>Pinsel ({activeStyle.artist})</span>
          </button>

          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-medium transition ${
              tool === 'eraser'
                ? 'border-[#e6c88a] bg-[#2e261c] text-[#f7ebd2]'
                : 'border-white/15 bg-transparent text-neutral-300 hover:bg-white/5'
            }`}
          >
            <EraserIcon className="h-6 w-6" />
            <span>Radiergummi</span>
          </button>

          <button
            type="button"
            onClick={() => setLoupeEnabled((v) => !v)}
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-medium transition ${
              loupeEnabled
                ? 'border-[#8fd3ff] bg-[#192b38] text-[#dff3ff]'
                : 'border-white/15 bg-transparent text-neutral-300 hover:bg-white/5'
            }`}
          >
            <LoupeIcon className="h-6 w-6" />
            <span>Lupe {loupeEnabled ? 'an' : 'aus'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <span>Größe</span>
            <input
              type="range"
              min={20}
              max={130}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="cursor-pointer"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSpeech}
              title={activeVoiceName ? `Stimme: ${activeVoiceName}` : 'Text vorlesen'}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#d6b87c]/60 bg-[#2b2217] px-3.5 py-2 text-xs font-semibold tracking-wide text-[#f3e5c6] hover:bg-[#3a2e1f]"
            >
              <span>{isSpeaking ? '■ Stopp' : `🔊 Vorlesen: ${speechStyle.artist}`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hauptbereich: Leinwand links, Farbtöpfe rechts */}
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_290px]">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#23201d] p-4">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDrawing}
            onPointerCancel={stopDrawing}
            onPointerLeave={() => {
              stopDrawing()
              setPointer((p) => ({ ...p, visible: false }))
            }}
            className="relative w-full max-w-[860px] touch-none select-none overflow-hidden rounded-md border-8 border-[#5b3b24] bg-[#141312] shadow-2xl"
            style={{ aspectRatio: '4 / 3', cursor: 'none' }}
          >
            <canvas
              ref={compositeCanvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="block h-full w-full"
            />

            {/* Runde Lupe inkl. gemalter Stile */}
            {loupeEnabled && pointer.visible && (
              <div
                key={compositeVersion}
                className="pointer-events-none absolute rounded-full border-4 border-[#d6b87c] shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
                style={{
                  width: LENS_SIZE,
                  height: LENS_SIZE,
                  left: pointer.x - LENS_SIZE / 2,
                  top: pointer.y - LENS_SIZE / 2,
                  backgroundImage: `url(${compositeCanvasRef.current?.toDataURL('image/png') ?? originalImg})`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: `${(stageRef.current?.clientWidth ?? 800) * LENS_ZOOM}px ${
                    (stageRef.current?.clientHeight ?? 600) * LENS_ZOOM
                  }px`,
                  backgroundPosition: `${-(pointer.x * LENS_ZOOM - LENS_SIZE / 2)}px ${-(
                    pointer.y * LENS_ZOOM -
                    LENS_SIZE / 2
                  )}px`,
                }}
              />
            )}

            {/* Echter Pinsel- oder Radiergummi-Cursor */}
            {!loupeEnabled && pointer.visible && (
              <>
                <div
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                  style={{
                    left: pointer.x,
                    top: pointer.y,
                    width: Math.max(
                      16,
                      (brushSize / CANVAS_WIDTH) * (stageRef.current?.clientWidth ?? 800)
                    ),
                    height: Math.max(
                      16,
                      (brushSize / CANVAS_WIDTH) * (stageRef.current?.clientWidth ?? 800)
                    ),
                    borderColor: tool === 'eraser' ? '#ffffff' : activeStyle.borderColor,
                    backgroundColor:
                      tool === 'eraser' ? 'rgba(255,255,255,0.15)' : `${activeStyle.potColor}28`,
                  }}
                />
                <div
                  className="pointer-events-none absolute drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]"
                  style={{
                    left: pointer.x - 4,
                    top: pointer.y - 44,
                  }}
                >
                  {tool === 'eraser' ? (
                    <EraserIcon className="h-11 w-11" />
                  ) : (
                    <BrushIcon color={activeStyle.potColor} className="h-12 w-12" />
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Rechte Seite: echte Farbtöpfe + aktiver Pinsel */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#1d1b19] p-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h2 className="text-sm font-semibold tracking-wide text-[#f3e5c6] uppercase">
              Farbtöpfe
            </h2>
            <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#141312] px-2.5 py-1">
              {tool === 'eraser' ? (
                <EraserIcon className="h-5 w-5" />
              ) : (
                <BrushIcon color={activeStyle.potColor} className="h-5 w-5" />
              )}
              <span className="text-xs text-neutral-200">
                {tool === 'eraser' ? 'Radierer' : activeStyle.potLabel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {STYLES.map((cfg) => {
              const isSelected = tool === 'brush' && selectedStyle === cfg.id
              return (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => selectPaintPot(cfg.id)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-2 py-1.5 text-left transition ${
                    isSelected
                      ? 'border-[#f3e5c6] bg-[#2e261c] ring-2 ring-[#f3e5c6]/30'
                      : 'border-white/10 bg-[#151311] hover:border-white/25'
                  }`}
                >
                  <PaintPotIcon
                    color={cfg.potColor}
                    highlight={cfg.potHighlight}
                    shadow={cfg.potShadow}
                    selected={isSelected}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{cfg.artist}</div>
                    <div className="truncate text-[11px] text-neutral-400">
                      {cfg.potLabel} · {cfg.movement}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </aside>
      </div>
    </section>
  )
}