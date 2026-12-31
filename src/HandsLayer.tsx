// src/HandsLayer.tsx
import { useState } from 'react'
import relaxedImg from './assets/adele_entspannt.png'

// Alle Werte in Pixeln des Originalbilds (1415 x 1416).
// Mit DEBUG = true werden die Bereiche sichtbar.
const IMG_W = 1415
const IMG_H = 1416
const DEBUG = false

// Bereich, der überblendet wird: Arme und Hände in beiden Haltungen
const AREA = '688,385 735,335 865,340 900,460 1092,460 1092,885 995,968 912,1016 774,1016 719,885 690,690'

// Klickflächen: erhobene Hände und Hände im Schoß
const HIT_UP = { x: 705, y: 350, w: 180, h: 140 }
const HIT_DOWN = { x: 770, y: 840, w: 135, h: 160 }

const FEATHER = 25 // Breite der weichen Kante

// Fenster für die Augen, die auch mit gesenkten Händen sichtbar sind.
// Dort bleiben Original und Augen-Animation zu sehen. [links, rechts, oben, unten]
const EYES = [
  [804, 903, 622, 644],
  [910, 1005, 648, 673],
  [818, 873, 683, 707],
  [881, 978, 723, 749],
  [892, 1005, 874, 910],
  [913, 1022, 973, 1008],
  [778, 879, 1034, 1071],
]
const eyeHoles = EYES.map(([l, r, t, b]) => {
  const x = (l + r) / 2
  const y = (t + b) / 2
  return `<path d="M${l} ${y} Q${x} ${2 * t - y} ${r} ${y} Q${x} ${2 * b - y} ${l} ${y}Z"/>`
}).join('')

const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${IMG_W} ${IMG_H}" preserveAspectRatio="none">
<filter id="f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${FEATHER}"/></filter>
<filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>
<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${IMG_W}" height="${IMG_H}">
<polygon points="${AREA}" fill="white" filter="url(#f)"/>
<g stroke="black" stroke-width="10">${eyeHoles.replaceAll('<path ', '<path filter="url(#g)" ')}</g></mask>
<rect width="${IMG_W}" height="${IMG_H}" mask="url(#m)"/></svg>`
const MASK = `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`

const pct = (value: number, total: number) => `${(value / total) * 100}%`

export function HandsLayer() {
  const [relaxed, setRelaxed] = useState(false)
  const hit = relaxed ? HIT_DOWN : HIT_UP

  return (
    <>
      <img
        src={relaxedImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
        style={{
          opacity: relaxed ? 1 : 0,
          maskImage: MASK,
          WebkitMaskImage: MASK,
          maskSize: '100% 100%',
          WebkitMaskSize: '100% 100%',
        }}
      />

      {DEBUG && (
        <svg
          viewBox={`0 0 ${IMG_W} ${IMG_H}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon points={AREA} fill="none" stroke="red" strokeWidth={4} />
          <rect x={hit.x} y={hit.y} width={hit.w} height={hit.h} fill="none" stroke="cyan" strokeWidth={4} />
        </svg>
      )}

      <button
        type="button"
        onClick={() => setRelaxed((v) => !v)}
        aria-pressed={relaxed}
        aria-label={relaxed ? 'Hände wieder heben' : 'Hände in den Schoß senken'}
        className="absolute cursor-pointer"
        style={{
          left: pct(hit.x, IMG_W),
          top: pct(hit.y, IMG_H),
          width: pct(hit.w, IMG_W),
          height: pct(hit.h, IMG_H),
        }}
      />
    </>
  )
}