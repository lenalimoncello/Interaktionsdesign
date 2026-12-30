// src/eyeTracking.ts

// Koordinaten in Pixeln des Originalbilds (Gustav_Klimt_046.jpg, 1415 x 1416).

const IMG_W = 1415
const IMG_H = 1416

type Point = [number, number]


interface EyeDefinition {
  left: Point // linker Augenwinkel
  right: Point // rechter Augenwinkel
  top: number // höchster Punkt (y)
  bottom: number // tiefster Punkt (y)
  pupil: Point
  iris: number // Radius der Iris/Pupille, die dem Mauszeiger folgt
  gold: Point // saubere Goldfläche, aus der das Lid "gemalt" wird
  clipX?: Point // nur für angeschnittene Augen: sichtbarer Bereich (von x, bis x)
  face?: boolean // Augen im Gesicht: feineres Lid, blinzeln gemeinsam
}

const EYE_DEFS: EyeDefinition[] = [
  { left: [811, 152], right: [839, 153], top: 143, bottom: 156, pupil: [826, 148], iris: 6, gold: [825, 138], face: true },
  { left: [869, 154], right: [900, 159], top: 147, bottom: 161, pupil: [886, 153], iris: 6, gold: [885, 143], face: true },
  { left: [804, 637], right: [903, 635], top: 622, bottom: 644, pupil: [850, 632], iris: 7, gold: [857, 613] },
  { left: [910, 663], right: [1005, 665], top: 648, bottom: 673, pupil: [963, 659], iris: 8, gold: [963, 640] },
  { left: [818, 695], right: [873, 694], top: 683, bottom: 707, pupil: [831, 694], iris: 7, gold: [836, 678] },
  { left: [881, 737], right: [978, 734], top: 723, bottom: 749, pupil: [930, 735], iris: 10, gold: [930, 713] },
  { left: [749, 872], right: [851, 872], clipX: [797, 854], top: 856, bottom: 885, pupil: [801, 872], iris: 8, gold: [815, 852] },
  { left: [892, 896], right: [1005, 894], top: 874, bottom: 910, pupil: [947, 893], iris: 15, gold: [947, 866] },
  { left: [785, 947], right: [885, 945], top: 934, bottom: 956, pupil: [832, 944], iris: 7, gold: [833, 928] },
  { left: [913, 995], right: [1022, 989], top: 973, bottom: 1008, pupil: [967, 989], iris: 9, gold: [967, 964] },
  { left: [778, 1054], right: [879, 1055], top: 1034, bottom: 1071, pupil: [819, 1052], iris: 11, gold: [813, 1027] },
  { left: [982, 1083], right: [1096, 1083], clipX: [978, 1040], top: 1064, bottom: 1093, pupil: [1031, 1078], iris: 8, gold: [1022, 1056] },
  { left: [874, 1133], right: [983, 1135], top: 1111, bottom: 1149, pupil: [930, 1130], iris: 10, gold: [930, 1103] },
  { left: [756, 1172], right: [869, 1171], top: 1146, bottom: 1189, pupil: [805, 1165], iris: 11, gold: [803, 1132] },
  { left: [853, 1219], right: [929, 1217], top: 1206, bottom: 1230, pupil: [902, 1217], iris: 7, gold: [880, 1201] },
  { left: [762, 1406], right: [901, 1406], top: 1377, bottom: 1421, pupil: [833, 1399], iris: 13, gold: [833, 1366] },
]

const BLINK_MS = 260
const LOOK_X = 0.18 // max. Ausschlag als Anteil der Augenbreite
const LOOK_Y = 0.14 // max. Ausschlag als Anteil der Augenhöhe

export function createEyeController(
  image: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number,
) {

  // Original in voller Auflösung als Quelle, gezeichnet wird in Bildkoordinaten
  const source = document.createElement('canvas')
  source.width = IMG_W
  source.height = IMG_H
  source.getContext('2d')!.drawImage(image, 0, 0, IMG_W, IMG_H)

  const eyes = EYE_DEFS.map((def) => ({
    def,
    irisSprite: createIrisSprite(source, def),
    eraser: createEraser(source, def),
    curX: 0,
    curY: 0,
    nextBlinkAt: -1,
  }))

  let pointer: { x: number; y: number } | null = null
  let lastTime = 0

  // nx/ny: Position relativ zum Bild (0..1). null oder außerhalb = Blick zurück zur Ruhe
  function setPointer(nx: number | null, ny: number | null) {
    const inside = nx !== null && ny !== null && nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1
    pointer = inside ? { x: nx! * IMG_W, y: ny! * IMG_H } : null
  }

  function updateAndRender(ctx: CanvasRenderingContext2D, time: number) {
    const dt = lastTime > 0 ? Math.min(0.05, (time - lastTime) / 1000) : 0.016
    lastTime = time

    ctx.clearRect(0, 0, canvasWidth, canvasHeight)
    ctx.save()
    ctx.scale(canvasWidth / IMG_W, canvasHeight / IMG_H)

    for (const eye of eyes) {
      const { def } = eye

      // Blick folgt dem Zeiger, Ausschlag passend zur Augengröße
      let tx = 0
      let ty = 0
      if (pointer) {
        const dx = pointer.x - def.pupil[0]
        const dy = pointer.y - def.pupil[1]
        const dist = Math.hypot(dx, dy) || 1
        const strength = Math.min(1, dist / 120)
        tx = (dx / dist) * (def.right[0] - def.left[0]) * LOOK_X * strength
        ty = (dy / dist) * (def.bottom - def.top) * LOOK_Y * strength
        // angeschnittene Augen: Iris nicht hinter die Schnittkante schieben
        if (def.clipX) tx = def.pupil[0] < (def.clipX[0] + def.clipX[1]) / 2
          ? Math.max(0, tx)
          : Math.min(0, tx)
      }

      const blend = 1 - Math.exp(-9 * dt)
      eye.curX += (tx - eye.curX) * blend
      eye.curY += (ty - eye.curY) * blend

      if (Math.hypot(eye.curX, eye.curY) > 0.05) {
        ctx.save()
        clipVisible(ctx, def)
        almondPath(ctx, def)
        ctx.clip()

        // erst die gemalte Iris abdecken, dann verschoben neu zeichnen
        const e = eye.eraser.width / 2
        ctx.drawImage(eye.eraser, def.pupil[0] - e, def.pupil[1] - e)
        const r = eye.irisSprite.width / 2
        ctx.drawImage(eye.irisSprite, def.pupil[0] - r + eye.curX, def.pupil[1] - r + eye.curY)
        ctx.restore()

      }



      // Blinzeln, jedes Auge in seinem eigenen Rhythmus

      if (eye.nextBlinkAt < 0) eye.nextBlinkAt = time + 500 + Math.random() * 4000
      if (def.face) eye.nextBlinkAt = eyes[0]!.nextBlinkAt
      const elapsed = time - eye.nextBlinkAt

      if (elapsed >= BLINK_MS) {

        eye.nextBlinkAt = time + 2000 + Math.random() * 4000

      } else if (elapsed > 0) {

        drawLid(ctx, source, def, Math.sin((elapsed / BLINK_MS) * Math.PI))

      }

    }



    ctx.restore()

  }



  return { setPointer, updateAndRender }

}



// Kontrollpunkte so, dass die Kurven genau durch top bzw. bottom laufen
function controls({ left, right, top, bottom }: EyeDefinition) {
  const x = (left[0] + right[0]) / 2
  const midY = (left[1] + right[1]) / 2
  return { x, topY: 2 * top - midY, bottomY: 2 * bottom - midY }
}

function almondPath(ctx: CanvasRenderingContext2D, def: EyeDefinition) {
  const c = controls(def)
  ctx.beginPath()
  ctx.moveTo(...def.left)
  ctx.quadraticCurveTo(c.x, c.topY, ...def.right)
  ctx.quadraticCurveTo(c.x, c.bottomY, ...def.left)
  ctx.closePath()
}

// Begrenzt das Zeichnen bei angeschnittenen Augen auf den sichtbaren Teil
function clipVisible(ctx: CanvasRenderingContext2D, { clipX }: EyeDefinition) {
  if (!clipX) return
  ctx.beginPath()
  ctx.rect(clipX[0], 0, clipX[1] - clipX[0], IMG_H)
  ctx.clip()
}

/** amount: 0 = offen, 1 = geschlossen */

function drawLid(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  def: EyeDefinition,
  amount: number,
) {

  const { left, right, top, bottom, gold, face } = def
  const c = controls(def)
  const edgeY = c.topY + (c.bottomY - c.topY) * amount
  const side = face ? 0.5 : 2   // seitlicher Überstand
  const arch = face ? 1 : 5     // Überstand der Kurven
  const cover = face ? 2 : 6    // Höhe der Textur über/unter dem Auge
  const l: Point = [left[0] - side, left[1]]
  const r: Point = [right[0] + side, right[1]]

  ctx.save()
  clipVisible(ctx, def)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(...l)
  ctx.quadraticCurveTo(c.x, c.topY - arch, ...r)
  ctx.quadraticCurveTo(c.x, edgeY + arch * amount, ...l)
  ctx.closePath()
  ctx.clip()

  // Goldtextur aus dem Gemälde über das Lid ziehen
  ctx.drawImage(
    source,
    gold[0] - 12, gold[1] - 4, 24, 8,
    l[0], top - cover, r[0] - l[0], bottom - top + 2 * cover,
  )

  ctx.restore()

  // Wimpernlinie an der Lidkante
  ctx.beginPath()
  ctx.moveTo(...left)
  ctx.quadraticCurveTo(c.x, edgeY, ...right)
  ctx.strokeStyle = face ? 'rgba(55, 35, 35, 0.75)' : 'rgba(70, 38, 12, 0.85)'
  ctx.lineWidth = face ? 1.2 : 2.5
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()

}



// Ausgeschnittene Iris mit leicht weichem Rand

function createIrisSprite(source: HTMLCanvasElement, def: EyeDefinition) {

  const r = def.iris + 1

  const { canvas, ctx } = createDisc(r)

  ctx.drawImage(source, def.pupil[0] - r, def.pupil[1] - r, r * 2, r * 2, 0, 0, r * 2, r * 2)

  fadeEdge(ctx, r, 0.8)

  return canvas

}



// Deckt die gemalte Iris ab: jede Zeile bekommt einen Verlauf zwischen

// den Farben links und rechts daneben, so bleibt die Pinselstruktur erhalten

function createEraser(source: HTMLCanvasElement, def: EyeDefinition) {

  const [px, py] = def.pupil

  const r = def.iris + 3

  const sctx = source.getContext('2d')!

  const { canvas, ctx } = createDisc(r)



  const colorAt = (x: number, y: number) => {

    const d = sctx.getImageData(Math.round(x) - 1, Math.round(y), 3, 1).data

    return `rgb(${(d[0]! + d[4]! + d[8]!) / 3}, ${(d[1]! + d[5]! + d[9]!) / 3}, ${(d[2]! + d[6]! + d[10]!) / 3})`

  }



  for (let row = 0; row < r * 2; row++) {

    let x0 = px - def.iris - 3

    let x1 = px + def.iris + 3

    // am Rand angeschnittene Augen haben nur auf einer Seite Farbe

    if (def.clipX && x0 < def.clipX[0]) x0 = x1

    if (def.clipX && x1 > def.clipX[1]) x1 = x0

    const gradient = ctx.createLinearGradient(0, 0, r * 2, 0)

    gradient.addColorStop(0, colorAt(x0, py - r + row))

    gradient.addColorStop(1, colorAt(x1, py - r + row))

    ctx.fillStyle = gradient

    ctx.fillRect(0, row, r * 2, 1)

  }

  fadeEdge(ctx, r, 0.75)

  return canvas

}



function createDisc(r: number) {

  const canvas = document.createElement('canvas')

  canvas.width = canvas.height = r * 2

  return { canvas, ctx: canvas.getContext('2d')! }

}



function fadeEdge(ctx: CanvasRenderingContext2D, r: number, solid: number) {

  const fade = ctx.createRadialGradient(r, r, r * solid, r, r, r)

  fade.addColorStop(0, 'rgba(0,0,0,1)')

  fade.addColorStop(1, 'rgba(0,0,0,0)')

  ctx.globalCompositeOperation = 'destination-in'

  ctx.fillStyle = fade

  ctx.fillRect(0, 0, r * 2, r * 2)

}