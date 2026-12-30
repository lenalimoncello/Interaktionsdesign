// src/musicShapes.ts
// Bereinigte, vereinfachte Umrisse für "Die Musik I" (862 x 667):
// - Sphinx ohne Vase im Hintergrund
// - Goldscheiben/-ornamente ohne das schwarze Feld dazwischen
export const IMAGE_W = 862
export const IMAGE_H = 667

export const SHAPES = {
  // Nur Skulptur (Kopf, Schultern, Brust, Körper bis Sockel) – ohne Vase oben dahinter
  sphinx: [
    'M795 198 L818 193 L843 196 L857 208 L859 235 L853 272 L855 340 L861 450 L861 666 L748 666 L742 585 L746 475 L756 392 L768 338 L774 282 L778 232 Z',
  ],

  // Kleines Horn oben an der Lyra
  horn: [
    'M404 36 L444 33 L485 35 L493 40 L482 46 L445 52 L405 58 L395 50 Z',
  ],

  // Relief-Maske unten links
  stone: [
    'M0 315 L28 312 L58 324 L74 352 L76 402 L68 468 L54 508 L16 516 L0 512 Z',
  ],

  // Obere/hintere Goldscheibe & Ranken-Kopf (ohne schwarze Aussparung dazwischen)
  gold2: [
    'M466 86 L494 62 L528 45 L558 48 L566 76 L552 112 L524 136 L492 142 L468 118 Z',
  ],

  // Untere Goldscheibe rechts neben der Lyra (ohne schwarzes Feld darüber)
  gold3: [
    'M530 232 L554 218 L580 226 L592 252 L584 278 L558 290 L533 278 Z',
  ],

  // Spielerin (Kopf, Kranz, Schulter/Arm, Kleid) – Lyra separat
  player: [
    'M142 0 L228 0 L262 18 L272 52 L255 92 L222 128 L206 168 L236 205 L278 258 L312 315 L318 460 L322 666 L64 666 L52 510 L42 378 L18 286 L12 222 L44 176 L92 145 L126 112 L134 56 Z',
  ],

  // Goldene Lyra als eigener Klangkörper
  lyre: [
    'M364 0 L414 0 L422 68 L442 124 L486 178 L492 268 L474 388 L452 404 L268 408 L232 342 L208 242 L212 168 L256 154 L318 210 L368 238 L392 162 L374 88 Z',
  ],
} as const