// src/klimtOperaEngine.ts
// Opern-Chor: Stimmen aus Glottis-Quelle + fünf Formantfiltern, dazu ein Horn.
// Die Ziehrichtung gibt die Tonart vor (links dunkel, rechts hell), die Akkorde folgen.

export type VoiceId = 'sphinx' | 'horn' | 'stone' | 'gold2' | 'gold3' | 'player'

/** tief -> hoch */
export const VOICE_IDS: VoiceId[] = ['sphinx', 'horn', 'stone', 'gold2', 'gold3', 'player']

export interface HarmonyState {
  keyName: string
  modeName: string
  chordName: string
}

export interface VoiceReading {
  level: number // 0..1, Lautstärke zum Animieren
  open: number // 0..1, Mundöffnung (hängt vom Vokal ab)
  note: string | null // z. B. "G4", null wenn still
  singing: boolean
}

/** Stand der Harmonie, damit eine Schleife jedes Mal gleich klingt. */
export interface HarmonySnapshot {
  key: number // Index in KEYS
  degree: number
  count: number
  chord: number[]
}

export function perVoice<T>(make: (id: VoiceId) => T): Record<VoiceId, T> {
  return Object.fromEntries(VOICE_IDS.map((id) => [id, make(id)])) as Record<VoiceId, T>
}

type Kind = 'bass' | 'tenor' | 'alto' | 'soprano' | 'horn'

interface VoiceConfig {
  kind: Kind
  lo: number // tiefste MIDI-Note
  hi: number // höchste MIDI-Note
  size: number // Formant-Verschiebung
  gain: number
  vibRate: number // Hz
  vibDepth: number // Cent
  pan: number
}

const CONFIG: Record<VoiceId, VoiceConfig> = {
  sphinx: { kind: 'bass', lo: 38, hi: 62, size: 0.98, gain: 0.85, vibRate: 5.3, vibDepth: 24, pan: 0.5 },
  horn: { kind: 'horn', lo: 41, hi: 70, size: 1, gain: 0.52, vibRate: 4.6, vibDepth: 3, pan: 0.1 },
  stone: { kind: 'tenor', lo: 48, hi: 72, size: 1, gain: 0.66, vibRate: 5.7, vibDepth: 28, pan: -0.55 },
  gold2: { kind: 'alto', lo: 55, hi: 79, size: 1, gain: 0.32, vibRate: 5.9, vibDepth: 30, pan: 0.25 },
  gold3: { kind: 'alto', lo: 57, hi: 81, size: 1.06, gain: 0.41, vibRate: 6.0, vibDepth: 32, pan: 0.38 },
  player: { kind: 'soprano', lo: 60, hi: 84, size: 1, gain: 0.52, vibRate: 6.1, vibDepth: 34, pan: -0.25 },
}

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']

// ---- Tonarten, von dunkel (links) nach hell (rechts) ----

export const KEYS = [
  // char = Stufe mit dem typischen Akkord dieses Modus
  { root: 'F♯', pc: 6, mode: 'Lokrisch', scale: [0, 1, 3, 5, 6, 8, 10], char: 4 },
  { root: 'C', pc: 0, mode: 'Phrygisch', scale: [0, 1, 3, 5, 7, 8, 10], char: 1 },
  { root: 'G', pc: 7, mode: 'Äolisch', scale: [0, 2, 3, 5, 7, 8, 10], char: 5 },
  { root: 'D', pc: 2, mode: 'Dorisch', scale: [0, 2, 3, 5, 7, 9, 10], char: 3 },
  { root: 'E', pc: 4, mode: 'Mixolydisch', scale: [0, 2, 4, 5, 7, 9, 10], char: 6 },
  { root: 'D', pc: 2, mode: 'Ionisch', scale: [0, 2, 4, 5, 7, 9, 11], char: 4 },
  { root: 'B♭', pc: 10, mode: 'Lydisch', scale: [0, 2, 4, 6, 7, 9, 11], char: 1 },
]
export const START_KEY = 5

const startHarmony = (): HarmonySnapshot => ({ key: START_KEY, degree: 0, count: 0, chord: [2, 6, 9] })

// ---- Stimmen: Formanten F1..F5 für u, o, a, e, i ----

const FORMANTS: Record<Exclude<Kind, 'horn'>, number[][]> = {
  bass: [
    [350, 600, 2400, 2675, 2950],
    [400, 750, 2400, 2600, 2900],
    [600, 1040, 2250, 2450, 2750],
    [400, 1620, 2400, 2800, 3100],
    [250, 1750, 2600, 3050, 3340],
  ],
  tenor: [
    [350, 600, 2700, 2900, 3300],
    [400, 800, 2600, 2800, 3000],
    [650, 1080, 2650, 2900, 3250],
    [400, 1700, 2600, 3200, 3580],
    [290, 1870, 2800, 3250, 3540],
  ],
  alto: [
    [325, 700, 2530, 3500, 4950],
    [450, 800, 2830, 3500, 4950],
    [800, 1150, 2800, 3500, 4950],
    [400, 1600, 2700, 3300, 4950],
    [350, 1700, 2700, 3700, 4950],
  ],
  soprano: [
    [325, 700, 2700, 3800, 4950],
    [450, 800, 2830, 3800, 4950],
    [800, 1150, 2900, 3900, 4950],
    [350, 2000, 2800, 3600, 4950],
    [270, 2140, 2950, 3900, 4950],
  ],
}
const VOWEL_OPEN = [0.3, 0.65, 1, 0.6, 0.28]
const BANDWIDTH = [90, 110, 160, 200, 260]
const LEVEL_DB: Record<Exclude<Kind, 'horn'>, number[]> = {
  bass: [0, -6, -9, -7, -16],
  tenor: [0, -6, -8, -6, -16],
  alto: [0, -6, -14, -14, -26],
  soprano: [0, -6, -14, -16, -28],
}
const dbToGain = (db: number) => Math.pow(10, db / 20)

interface VoiceNodes {
  oscs: OscillatorNode[]
  vib: GainNode
  out: GainNode
  analyser: AnalyserNode
  formants: BiquadFilterNode[]
  lowpass: BiquadFilterNode[] // nur Horn
}

interface Lead {
  y01: number // 0 = tief, 1 = hoch
  together: boolean // singen die anderen mit?
  note: number | null
}

const mod12 = (n: number) => ((n % 12) + 12) % 12
const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
const noteName = (m: number) => `${NOTE_NAMES[mod12(m)] ?? '?'}${Math.floor(m / 12) - 1}`
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const hash01 = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/** Der Ton zwischen lo und hi mit passender Tonklasse, der target am nächsten liegt. */
function nearest(target: number, pcs: number[], lo: number, hi: number): number {
  let best = lo
  let dist = Infinity
  for (let n = lo; n <= hi; n++) {
    if (pcs.includes(mod12(n)) && Math.abs(n - target) < dist) {
      best = n
      dist = Math.abs(n - target)
    }
  }
  return best
}

export class KlimtOperaEngine {
  private ctx: AudioContext | null = null
  private lyre: GainNode | null = null
  private output: DynamicsCompressorNode | null = null
  private nodes: Partial<Record<VoiceId, VoiceNodes>> = {}
  private state = perVoice(() => ({ note: null as number | null, level: 0, open: 0.5 }))
  private accompany = perVoice(() => true)
  private leads = new Map<VoiceId, Lead>()
  private leadOrder: VoiceId[] = []
  private harmony = startHarmony()
  private lastMain: VoiceId | null = null
  private lastPitch = 0
  private lastKey = START_KEY
  private vowel = 0.5
  private readonly scratch = new Float32Array(256)

  /** Muss in einem Klick/Touch aufgerufen werden, sonst blockiert der Browser den Ton. */
  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    this.ctx = ctx
    if (ctx.state === 'suspended') void ctx.resume()

    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -22
    compressor.ratio.value = 4
    compressor.connect(ctx.destination)
    this.output = compressor

    const master = ctx.createGain()
    master.gain.value = 0.8
    master.connect(compressor)

    this.lyre = ctx.createGain()
    this.lyre.connect(master)

    const reverb = ctx.createConvolver()
    reverb.buffer = this.createReverbImpulse(ctx, 4.4, 2.3)
    const wet = ctx.createGain()
    wet.gain.value = 0.5
    master.connect(reverb)
    reverb.connect(wet)
    wet.connect(compressor)

    // Stimmquelle: obertonreiche Glottiswelle
    const wave = (rolloff: number) => {
      const real = new Float32Array(80)
      const imag = new Float32Array(80)
      for (let n = 1; n < 80; n++) imag[n] = 1 / Math.pow(n, rolloff)
      return ctx.createPeriodicWave(real, imag)
    }
    const glottis = wave(1.45)
    const brass = wave(1.05)

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1

    VOICE_IDS.forEach((id, index) => {
      const cfg = CONFIG[id]
      const isHorn = cfg.kind === 'horn'

      const oscs = (isHorn ? [-1.5, 1.5] : [-3, 4]).map((detune) => {
        const o = ctx.createOscillator()
        o.setPeriodicWave(isHorn ? brass : glottis)
        o.detune.value = detune
        return o
      })

      const lfo = ctx.createOscillator()
      lfo.frequency.value = cfg.vibRate
      const vib = ctx.createGain()
      vib.gain.value = 0
      lfo.connect(vib)
      const drift = ctx.createOscillator()
      drift.frequency.value = 0.31 + index * 0.07
      const driftGain = ctx.createGain()
      driftGain.gain.value = isHorn ? 2 : 5
      drift.connect(driftGain)

      const source = ctx.createGain()
      source.gain.value = 0.5
      for (const o of oscs) {
        vib.connect(o.detune)
        driftGain.connect(o.detune)
        o.connect(source)
      }

      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      noise.loop = true
      const noiseGain = ctx.createGain()
      noiseGain.gain.value = isHorn ? 0.025 : 0.16
      noise.connect(noiseGain)
      noiseGain.connect(source)

      const amp = ctx.createGain()
      const out = ctx.createGain()
      out.gain.value = 0

      const formants: BiquadFilterNode[] = []
      const lowpass: BiquadFilterNode[] = []

      if (isHorn) {
        // Waldhorn: runder Buckel um 450 Hz, darüber fällt der Klang steil ab.
        // Der Tiefpass (24 dB) öffnet sich beim Anblasen.
        const body = ctx.createBiquadFilter()
        body.type = 'peaking'
        body.frequency.value = 450
        body.Q.value = 1.1
        body.gain.value = 9
        const thin = ctx.createBiquadFilter()
        thin.type = 'highpass'
        thin.frequency.value = 90
        for (const q of [-2, 1]) {
          const f = ctx.createBiquadFilter()
          f.type = 'lowpass'
          f.Q.value = q // beim Tiefpass in dB
          f.frequency.value = 900
          lowpass.push(f)
        }
        source.connect(thin)
        thin.connect(body)
        body.connect(lowpass[0]!)
        lowpass[0]!.connect(lowpass[1]!)
        lowpass[1]!.connect(amp)
      } else {
        const levels = LEVEL_DB[cfg.kind as Exclude<Kind, 'horn'>]
        for (let k = 0; k < 5; k++) {
          const f = ctx.createBiquadFilter()
          f.type = 'bandpass'
          f.frequency.value = 500
          f.Q.value = 8
          const g = ctx.createGain()
          g.gain.value = dbToGain(levels[k] ?? -20) * 2.4
          source.connect(f)
          f.connect(g)
          g.connect(amp)
          formants.push(f)
        }
        const trem = ctx.createGain()
        trem.gain.value = 0.1
        lfo.connect(trem)
        trem.connect(amp.gain)
      }

      amp.connect(out)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      out.connect(analyser)
      const pan = ctx.createStereoPanner()
      pan.pan.value = cfg.pan
      out.connect(pan)
      pan.connect(master)

      for (const o of oscs) o.start()
      noise.start()
      lfo.start()
      drift.start()
      this.nodes[id] = { oscs, vib, out, analyser, formants, lowpass }
    })
  }

  // ---- Steuerung durch die Figuren ----

  /** y01: tief bis hoch. key: Index in KEYS. together: die anderen singen mit. */
  public singStart(id: VoiceId, y01: number, key: number, together: boolean): void {
    this.init()
    this.leads.set(id, { y01: clamp01(y01), together, note: null })
    this.leadOrder = this.leadOrder.filter((v) => v !== id).concat(id)
    this.chooseKey(key)
    this.apply()
  }

  public singMove(id: VoiceId, y01: number, key: number, change: boolean): void {
    const lead = this.leads.get(id)
    if (!lead) return
    lead.y01 = clamp01(y01)
    this.leadOrder = this.leadOrder.filter((v) => v !== id).concat(id)
    if (change) this.chooseKey(key)
    this.apply(change)
  }

  public singEnd(id: VoiceId): void {
    if (!this.leads.delete(id)) return
    this.leadOrder = this.leadOrder.filter((v) => v !== id)
    this.apply()
  }

  public getKey(): number {
    return this.harmony.key
  }

  /** Neue Tonart: sofort auf deren Grundakkord. */
  public setKey(key: number): void {
    this.chooseKey(key)
    this.apply()
  }

  private chooseKey(index: number): void {
    const key = Math.max(0, Math.min(KEYS.length - 1, index))
    // hellere Tonarten klingen auch mit hellerem Vokal (von o über a nach e)
    this.vowel = 0.2 + (key / (KEYS.length - 1)) * 0.55
    if (key === this.harmony.key) return
    this.harmony.key = key
    this.harmony.degree = 0
    this.harmony.chord = this.triad(0)
  }

  /** Wer darf beim Zusammensingen einstimmen? */
  public setAccompany(id: VoiceId, on: boolean): void {
    this.accompany[id] = on
    this.apply()
  }

  public snapshot(): HarmonySnapshot {
    return { ...this.harmony, chord: [...this.harmony.chord] }
  }

  public restore(s: HarmonySnapshot): void {
    this.harmony = { ...s, chord: [...s.chord] }
    this.lastKey = s.key
    this.lastMain = null
  }

  /** Lyra: zupft den Akkord, der gerade gilt. */
  public pluck(): void {
    this.init()
    const ctx = this.ctx
    const lyre = this.lyre
    if (!ctx || !lyre) return
    const now = ctx.currentTime
    const pcs = this.harmony.chord
    let m = 57
    for (let i = 0; i <= Math.min(pcs.length, 4); i++) {
      while (mod12(m) !== pcs[i % pcs.length]) m++
      const t = now + i * 0.075
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.2, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.2)
      g.connect(lyre)
      // eine Oktave und eine Quinte darüber, damit die Saiten durch den Chor klingen
      for (const [type, mult] of [['triangle', 1], ['triangle', 2], ['sine', 3]] as const) {
        const osc = ctx.createOscillator()
        osc.type = type
        osc.frequency.value = midiToHz(m) * mult
        osc.connect(g)
        osc.start(t)
        osc.stop(t + 2.3)
      }
      m++
    }
  }

  /** Der Akkord, solange gemeinsam gesungen wird, sonst null. */
  public choirChord(): string | null {
    return [...this.leads.values()].some((l) => l.together) ? this.harmony.chord.join() : null
  }

  // ---- Aufnahme als Audio ----

  /** Schneidet den Gesamtklang mit. stop() liefert die Audiodaten. */
  public capture(): { stop: () => Promise<Blob> } {
    this.init()
    const ctx = this.ctx!
    const output = this.output!
    const dest = ctx.createMediaStreamDestination()
    output.connect(dest)
    const recorder = new MediaRecorder(dest.stream)
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => chunks.push(e.data)
    recorder.start()
    return {
      stop: () =>
        new Promise((resolve) => {
          recorder.onstop = () => {
            output.disconnect(dest)
            resolve(new Blob(chunks, { type: recorder.mimeType }))
          }
          recorder.stop()
        }),
    }
  }

  /** Wandelt den Mitschnitt in WAV um, das überall abspielbar ist. */
  public async toWav(blob: Blob): Promise<Blob> {
    const audio = await this.ctx!.decodeAudioData(await blob.arrayBuffer())
    const channels = audio.numberOfChannels
    const size = audio.length * channels * 2
    const view = new DataView(new ArrayBuffer(44 + size))
    const text = (at: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i))
    }
    text(0, 'RIFF')
    view.setUint32(4, 36 + size, true)
    text(8, 'WAVE')
    text(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, channels, true)
    view.setUint32(24, audio.sampleRate, true)
    view.setUint32(28, audio.sampleRate * channels * 2, true)
    view.setUint16(32, channels * 2, true)
    view.setUint16(34, 16, true)
    text(36, 'data')
    view.setUint32(40, size, true)
    const data = Array.from({ length: channels }, (_, c) => audio.getChannelData(c))
    let at = 44
    for (let i = 0; i < audio.length; i++) {
      for (const channel of data) {
        view.setInt16(at, Math.max(-1, Math.min(1, channel[i]!)) * 0x7fff, true)
        at += 2
      }
    }
    return new Blob([view.buffer], { type: 'audio/wav' })
  }

  // ---- Anzeige ----

  public getVoice(id: VoiceId): VoiceReading {
    const vs = this.state[id]
    const nodes = this.nodes[id]
    let rms = 0
    if (nodes && vs.note !== null) {
      nodes.analyser.getFloatTimeDomainData(this.scratch)
      let sum = 0
      for (const s of this.scratch) sum += s * s
      rms = Math.sqrt(sum / this.scratch.length)
    }
    vs.level += (Math.min(1, rms * 5) - vs.level) * 0.25
    return {
      level: vs.level,
      open: vs.open,
      note: vs.note === null ? null : noteName(vs.note),
      singing: vs.note !== null,
    }
  }

  public getHarmony(): HarmonyState {
    const h = this.harmony
    return {
      keyName: KEYS[h.key]!.root,
      modeName: KEYS[h.key]!.mode,
      chordName: chordLabel(h.chord),
    }
  }

  public dispose(): void {
    void this.ctx?.close()
    this.ctx = null
    this.output = null
    this.nodes = {}
  }

  // ---- Harmonie ----

  private get scale(): number[] {
    const k = KEYS[this.harmony.key]!
    return k.scale.map((i) => mod12(k.pc + i))
  }

  private triad(degree: number): number[] {
    return [0, 2, 4].map((o) => this.scale[(degree + o) % 7]!)
  }

  /** Wählt den nächsten Akkord und den Ton der führenden Stimme darin. */
  private advance(target: number, lo: number, hi: number, newKey: boolean): void {
    const h = this.harmony
    h.count++
    if (newKey) return

    const note = nearest(target, this.scale, lo, hi)
    const { char } = KEYS[h.key]!
    let bestScore = -Infinity
    for (let degree = 0; degree < 7; degree++) {
      const pcs = this.triad(degree)
      if (degree !== 0 && mod12(pcs[2]! - pcs[0]!) !== 7) continue // verminderte Akkorde auslassen
      // Septime oder None als Farbe
      const extra = this.scale[(degree + (h.count % 2 ? 6 : 1)) % 7]!
      const colored = h.count % 3 === 0 || !pcs.includes(mod12(note))
      if (colored && (h.count % 2 || mod12(extra - pcs[0]!) === 2)) pcs.push(extra)
      if (!pcs.includes(mod12(note))) continue
      // Grundakkord und typischer Akkord des Modus wechseln sich bevorzugt ab
      const score =
        (degree === 0 ? 1.3 : degree === char ? 1.1 : degree === 3 || degree === 4 ? 0.6 : 0.3) -
        (degree === h.degree ? 0.8 : 0) +
        0.7 * hash01(h.count * 7 + degree)
      if (score > bestScore) {
        bestScore = score
        h.degree = degree
        h.chord = pcs
      }
    }
  }

  private followerNote(id: VoiceId, taken: Set<number>): number {
    const cfg = CONFIG[id]
    const pcs = this.harmony.chord
    const home = cfg.lo + (cfg.hi - cfg.lo) * 0.35
    const prev = this.state[id].note ?? home
    const covered = new Set([...taken].map(mod12))
    let best = cfg.lo
    let bestCost = Infinity
    for (let n = cfg.lo; n <= cfg.hi; n++) {
      if (!pcs.includes(mod12(n))) continue
      let cost = Math.abs(n - prev) + 0.45 * Math.abs(n - home)
      if (id === 'sphinx' && mod12(n) !== pcs[0]) cost += 8 // Bass bevorzugt den Grundton
      if (covered.has(mod12(n))) cost += 3 // alle Akkordtöne sollen vorkommen
      if (taken.has(n)) cost += 6
      if (cost < bestCost) {
        bestCost = cost
        best = n
      }
    }
    return best
  }

  private apply(change = true): void {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const main = this.leadOrder[this.leadOrder.length - 1]
    // Jeder Ton der Tonleiter bekommt ein gleich großes Feld, die Melodie folgt ihm direkt
    const stepNote = (id: VoiceId) => {
      const { lo, hi } = CONFIG[id]
      const notes: number[] = []
      for (let n = lo; n <= hi; n++) if (this.scale.includes(mod12(n))) notes.push(n)
      const step = Math.floor((this.leads.get(id)?.y01 ?? 0.5) * notes.length)
      return notes[Math.min(notes.length - 1, step)]!
    }

    if (main === undefined) this.lastMain = null
    else {
      // neuer Akkord bei neuer Tonart, neuem Einsatz oder größerem Tonschritt
      const newKey = this.harmony.key !== this.lastKey
      const note = stepNote(main)
      const moved = newKey || main !== this.lastMain || Math.abs(note - this.lastPitch) >= 2
      if (change && moved) {
        this.advance(note, CONFIG[main].lo, CONFIG[main].hi, newKey)
        this.lastKey = this.harmony.key
        this.lastMain = main
        this.lastPitch = note
      }
    }

    const taken = new Set<number>()
    for (const [id, lead] of this.leads) {
      lead.note = stepNote(id)
      taken.add(lead.note)
    }

    const choir = [...this.leads.values()].some((l) => l.together)

    for (const id of VOICE_IDS) {
      const nodes = this.nodes[id]
      if (!nodes) continue
      const cfg = CONFIG[id]
      const isHorn = cfg.kind === 'horn'
      const vs = this.state[id]
      const lead = this.leads.get(id)

      let note: number | null = null
      if (lead) note = lead.note
      else if (choir && this.accompany[id]) {
        note = this.followerNote(id, taken)
        taken.add(note)
      }

      if (note === null) {
        vs.note = null
        nodes.out.gain.setTargetAtTime(0, now, isHorn ? 0.12 : 0.28)
        continue
      }

      const hz = midiToHz(note)
      const fresh = vs.note === null
      const changed = vs.note !== note
      for (const osc of nodes.oscs) {
        if (fresh) {
          osc.frequency.cancelScheduledValues(now)
          // das Horn "rutscht" beim Anblasen leicht in den Ton
          osc.frequency.setValueAtTime(isHorn ? hz * 0.97 : hz, now)
          if (isHorn) osc.frequency.setTargetAtTime(hz, now, 0.018)
        } else {
          // Stimmen gleiten, das Horn wechselt fast direkt (Ventile)
          osc.frequency.setTargetAtTime(hz, now, isHorn ? 0.03 : lead ? 0.12 : 0.45)
        }
      }
      if (fresh) {
        nodes.vib.gain.cancelScheduledValues(now)
        nodes.vib.gain.setValueAtTime(0, now)
        nodes.vib.gain.setTargetAtTime(cfg.vibDepth, now + 0.28, 0.3)
      }
      vs.note = note
      // das Horn tritt auch als Begleitung nicht zurück
      nodes.out.gain.setTargetAtTime(cfg.gain * (lead || isHorn ? 1 : 0.55), now, isHorn ? 0.05 : lead ? 0.12 : 0.35)
      if (isHorn) this.blow(nodes, hz, now, changed)
      else this.applyTimbre(id, nodes, hz, now)
    }
  }

  private blow(nodes: VoiceNodes, hz: number, now: number, attack: boolean): void {
    const cutoff = Math.min(2600, 420 + hz * 1.6 + this.vowel * 900)
    for (const f of nodes.lowpass) {
      f.frequency.cancelScheduledValues(now)
      if (attack) {
        // Anstoß: erst dumpf, kurz strahlend, dann rund
        f.frequency.setValueAtTime(Math.max(200, hz), now)
        f.frequency.linearRampToValueAtTime(cutoff * 1.35, now + 0.07)
        f.frequency.setTargetAtTime(cutoff, now + 0.07, 0.12)
      } else {
        f.frequency.setTargetAtTime(cutoff, now, 0.08)
      }
    }
    this.state.horn.open = 0.4 + this.vowel * 0.4
  }

  private applyTimbre(id: VoiceId, nodes: VoiceNodes, hz: number, now: number): void {
    const cfg = CONFIG[id]
    if (cfg.kind === 'horn') return
    const table = FORMANTS[cfg.kind]
    const pos = this.vowel * (table.length - 1)
    const i0 = Math.min(table.length - 2, Math.floor(pos))
    const t = pos - i0
    const a = table[i0]!
    const b = table[i0 + 1]!
    nodes.formants.forEach((f, k) => {
      let center = (a[k]! + (b[k]! - a[k]!) * t) * cfg.size
      if (k === 0 && (cfg.kind === 'soprano' || cfg.kind === 'alto') && hz > center * 0.85) {
        center = Math.min(1150, hz * 1.04)
      }
      f.frequency.setTargetAtTime(center, now, 0.05)
      f.Q.setTargetAtTime(center / BANDWIDTH[k]!, now, 0.05)
    })
    this.state[id].open = VOWEL_OPEN[i0]! + (VOWEL_OPEN[i0 + 1]! - VOWEL_OPEN[i0]!) * t
  }

  private createReverbImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay)
      }
    }
    return buffer
  }
}

/** Benennt einen Akkord aus seinen Tonklassen, z. B. "Dm7" oder "Gsus4". */
function chordLabel(pcs: number[]): string {
  const root = pcs[0] ?? 0
  const has = (i: number) => pcs.some((pc) => mod12(pc - root) === i)
  const name = NOTE_NAMES[root] ?? ''
  const minor = has(3)
  if (minor && has(6) && !has(7)) return `${name}${has(10) ? 'ø7' : '°'}`
  if (!minor && !has(4)) return `${name}${has(5) ? 'sus4' : ''}`
  let suffix = minor ? 'm' : ''
  if (has(11)) suffix += 'maj7'
  else if (has(10)) suffix += '7'
  if (has(2)) suffix += 'add9'
  return `${name}${suffix}`
}