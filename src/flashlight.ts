// src/flashlight.ts

// Koordinaten in Pixeln des Originalbilds (1415 x 1416)
const IMG_W = 1415
const IMG_H = 1416
const SWITCH = { x: 53, y: 0, w: 80, h: 77 } // graues Quadrat oben links

const LIGHT_RADIUS = 0.1 // Radius des Lichtkegels als Anteil der Bildbreite

/**
 * container: Element, das Bild, Augen und Spiralen enthält und genau so groß
 * ist wie das dargestellte Bild.
 */
export function createFlashlight(container: HTMLElement, darkSrc = '/adele_dunkel.jpeg') {
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative'

  // Dunkles Bild als oberste Ebene. Ein Loch in der Maske zeigt, was darunter liegt.
  const overlay = document.createElement('img')
  overlay.src = darkSrc
  overlay.alt = ''
  Object.assign(overlay.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '1000',
    pointerEvents: 'none', // Klicks und Mausbewegung gehen an den Container
    opacity: '0',
    transition: 'opacity 0.4s',
  })
  container.appendChild(overlay)

  let dark = false

  function position(e: PointerEvent | MouseEvent) {
    const rect = container.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, rect }
  }

  function onSwitch(e: PointerEvent | MouseEvent) {
    const { x, y, rect } = position(e)
    const ix = (x / rect.width) * IMG_W
    const iy = (y / rect.height) * IMG_H
    return ix >= SWITCH.x && ix <= SWITCH.x + SWITCH.w && iy >= SWITCH.y && iy <= SWITCH.y + SWITCH.h
  }

  function moveLight(e: PointerEvent | MouseEvent) {
    const { x, y, rect } = position(e)
    const radius = rect.width * LIGHT_RADIUS
    const mask = `radial-gradient(circle ${radius}px at ${x}px ${y}px, transparent 0%, transparent 55%, black 100%)`
    overlay.style.maskImage = mask
    overlay.style.setProperty('-webkit-mask-image', mask)
  }

  function setDark(value: boolean) {
    dark = value
    overlay.style.opacity = dark ? '1' : '0'
    container.style.touchAction = dark ? 'none' : '' // Finger bewegt das Licht statt zu scrollen
  }

  function onClick(e: MouseEvent) {
    if (!onSwitch(e)) return
    moveLight(e)
    setDark(!dark)
  }

  function onMove(e: PointerEvent) {
    moveLight(e)
    container.style.cursor = onSwitch(e) ? 'pointer' : dark ? 'none' : ''
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') setDark(false)
  }

  container.addEventListener('click', onClick)
  container.addEventListener('pointermove', onMove)
  container.addEventListener('pointerdown', onMove)
  window.addEventListener('keydown', onKey)

  return function destroy() {
    container.removeEventListener('click', onClick)
    container.removeEventListener('pointermove', onMove)
    container.removeEventListener('pointerdown', onMove)
    window.removeEventListener('keydown', onKey)
    overlay.remove()
  }
}