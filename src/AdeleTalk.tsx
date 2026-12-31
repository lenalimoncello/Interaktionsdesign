// src/AdeleTalk.tsx
import { useEffect, useRef, useState } from 'react'

const GREETING = 'Grüß Gott.'

// Hier deine Fragen und Antworten eintragen
const QUESTIONS = [
  { question: 'Frage 1', answer: 'Hier steht meine erste Antwort.' },
  { question: 'Frage 2', answer: 'Hier steht meine zweite Antwort.' },
  { question: 'Frage 3', answer: 'Hier steht meine dritte Antwort.' },
]

// Mund in Pixeln des Originalbilds (1415 x 1416)
const IMG_W = 1415
const IMG_H = 1416
const LEFT = [830, 218] as const
const RIGHT = [873, 223] as const
const MAX_OPEN = 6 // wie weit sich der Mund öffnet

function pickVoice() {
  const german = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('de'))
  const female = german.filter((v) => /ingrid|anna|petra|helena|katja|seraphina|hedda/i.test(v.name))
  const austrian = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-') === 'de-AT'
  return female.find(austrian) ?? female[0] ?? german.find(austrian) ?? german[0] ?? null
}

export function useAdeleVoice() {
  const [speaking, setSpeaking] = useState(false)
  const [greeted, setGreeted] = useState(false)
  const [spoken, setSpoken] = useState('')
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    window.speechSynthesis?.getVoices() // Stimmen früh laden
    return () => window.speechSynthesis?.cancel()
  }, [])

  function say(text: string) {
    setSpoken(text)
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'de-AT'
    const voice = pickVoice()
    if (voice) u.voice = voice
    u.rate = 0.9
    // nur die neueste Ansage darf den Mund steuern
    const stop = () => current.current === u && setSpeaking(false)
    u.onstart = () => current.current === u && setSpeaking(true)
    u.onend = stop
    u.onerror = stop
    current.current = u
    window.speechSynthesis.speak(u)
  }

  function greet() {
    setGreeted(true)
    say(GREETING)
  }

  return { speaking, greeted, spoken, say, greet }
}

export function TalkingMouth({
  image,
  speaking,
  onClick,
}: {
  image: HTMLImageElement | null
  speaking: boolean
  onClick: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || !image || !speaking) return

    // Unterlippe samt etwas Kinn einmal ausschneiden, mit weichem Rand
    const lip = document.createElement('canvas')
    lip.width = 56
    lip.height = 30
    const l = lip.getContext('2d')!
    const kx = image.naturalWidth / IMG_W
    const ky = image.naturalHeight / IMG_H
    l.drawImage(image, 824 * kx, 218 * ky, 56 * kx, 30 * ky, 0, 0, 56, 30)
    l.globalCompositeOperation = 'destination-in'
    l.translate(28, 6)
    l.scale(1, 0.85)
    const fade = l.createRadialGradient(0, 0, 18, 0, 0, 28)
    fade.addColorStop(0, '#000')
    fade.addColorStop(1, 'transparent')
    l.fillStyle = fade
    l.fillRect(-28, -10, 56, 40)

    let frame = 0
    const render = (time: number) => {
      // zwei überlagerte Wellen, damit es nicht mechanisch wirkt
      const open = MAX_OPEN * Math.abs(Math.sin(time * 0.011) * (0.65 + 0.35 * Math.sin(time * 0.0047)))
      ctx.clearRect(0, 0, IMG_W, IMG_H)
      ctx.drawImage(lip, 824, 218 + open * 0.8)
      ctx.beginPath()
      ctx.moveTo(LEFT[0] + 5, LEFT[1] + 1)
      ctx.quadraticCurveTo(851, 219, RIGHT[0] - 7, RIGHT[1])
      ctx.quadraticCurveTo(851, 222 + open * 1.7, LEFT[0] + 5, LEFT[1] + 1)
      ctx.fillStyle = '#4a1c17'
      ctx.fill()
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, IMG_W, IMG_H)
    }
  }, [image, speaking])

  return (
    <>
      <canvas
        ref={canvasRef}
        width={IMG_W}
        height={IMG_H}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <button
        type="button"
        onClick={onClick}
        aria-label="Adele begrüßen"
        className="absolute cursor-pointer"
        style={{ left: '57.6%', top: '14.1%', width: '5.3%', height: '3.2%' }}
      />
    </>
  )
}

export function QuestionList({ spoken, onAsk }: { spoken: string; onAsk: (answer: string) => void }) {
  return (
    <div className="space-y-2 pt-2">
      {QUESTIONS.map((q) => (
        <button
          key={q.question}
          type="button"
          onClick={() => onAsk(q.answer)}
          className="block w-full cursor-pointer rounded-md border border-neutral-300 px-3 py-2 text-left text-sm hover:border-neutral-900"
        >
          {q.question}
        </button>
      ))}
      <p aria-live="polite" className="text-sm leading-relaxed italic">
        {spoken}
      </p>
    </div>
  )
}