/** All game sound. Files come from scripts/makeAudio.ts. Silent until the first user gesture; never throws. */
import { Howl, Howler } from 'howler'

export type SfxName =
  | 'flick' | 'hit1' | 'hit2' | 'hit3' | 'wall' | 'topple' | 'fall' | 'spin'
  | 'bell' | 'page' | 'tap' | 'coin' | 'buy' | 'win' | 'lose'

/** quiet on purpose: sound marks events, it never runs the show */
const MASTER = 0.6, SPIN_VOLUME = 0.16, HIT_GAP = 130
/** sounds a battle needs without a loading delay; fetched along with the first flick */
const BATTLE: SfxName[] = ['hit1', 'hit2', 'hit3', 'wall', 'topple', 'fall']

let enabled = true
let unlocked = false
const howls = new Map<string, Howl>()
const dead = new Set<string>()

const clamp = (x: number, a = 0, b = 1) => (x >= a ? Math.min(b, x) : a) // NaN becomes a
const hidden = () => typeof document !== 'undefined' && document.hidden
const audible = () => enabled && unlocked && !hidden()

function quietly(f: () => void) {
  try { f() } catch { /* sound is optional */ }
}

/** Loaded on first use. `slot` keeps separate instances of a loop apart; Howler shares the decoded file. */
function howl(name: SfxName, slot = '', loop = false): Howl | null {
  const key = name + slot
  if (dead.has(key)) return null
  let h = howls.get(key)
  if (!h) {
    h = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/${name}.wav`], html5: false, loop, volume: loop ? 0 : 1,
      onloaderror: () => { dead.add(key); howls.delete(key) },
    })
    howls.set(key, h)
  }
  return h
}

/** Safe to drive every frame: before this is true Howler would queue each call. */
const ready = (h: Howl) => h.state() === 'loaded' && Howler.ctx?.state === 'running'

/** A continuously driven loop with smoothed volume and rate. */
class Drone {
  private vol = 0
  private rate = 1
  private sentVol = 0
  private sentRate = 1
  private on = false
  private last = 0
  private readonly name: SfxName
  private readonly slot: string
  constructor(name: SfxName, slot: string) { this.name = name; this.slot = slot }

  drive(volume: number, rate: number) {
    if (!this.on && volume <= 0) return
    const h = howl(this.name, this.slot, true)
    if (!h || !ready(h)) return
    const now = performance.now(), k = 1 - Math.exp(-Math.min(100, now - this.last) / 60)
    this.last = now
    if (!this.on) {
      this.on = true; this.vol = this.sentVol = 0; this.rate = this.sentRate = rate
      h.volume(0); h.rate(rate)
      if (!h.playing()) h.play() // may still be running if restarted during stop()'s ramp
    }
    this.vol += (volume - this.vol) * k
    this.rate += (rate - this.rate) * k
    if (volume <= 0 && this.vol < 0.004) { this.stop(); return }
    if (Math.abs(this.vol - this.sentVol) > 0.004) h.volume((this.sentVol = this.vol))
    if (Math.abs(this.rate - this.sentRate) > 0.008) h.rate((this.sentRate = this.rate))
  }

  /** Short ramp first, so cutting a loop never clicks. */
  stop() {
    if (!this.on) return
    this.on = false
    const h = howls.get(this.name + this.slot)
    if (!h) return
    h.fade(this.vol, 0, 80)
    setTimeout(() => quietly(() => { if (!this.on) h.stop() }), 110)
  }
}
/** one whirr for the whole desk, not one per rubber */
const whirr = new Drone('spin', '')
const levels = [0, 0]

function stopSpins() {
  levels.fill(0); quietly(() => whirr.stop())
}

let lastHit = 0
let lastPower = 0

export const sfx = {
  play(name: SfxName, opts: { volume?: number; rate?: number } = {}) {
    if (!audible()) return
    quietly(() => {
      const h = howl(name)
      if (!h) return
      const id = h.play()
      h.volume(clamp(opts.volume ?? 1), id)
      if (opts.rate !== undefined) h.rate(clamp(opts.rate, 0.5, 4), id)
      if (name === 'flick') for (const n of BATTLE) howl(n)
    })
  },

  /** power about 5 (a graze) to 80 (a full smash) */
  hit(power: number) {
    if (!audible()) return
    const now = performance.now()
    // grazes are silent, and a flurry of contacts makes one sound, not twenty
    if (power < 7 || (now - lastHit < HIT_GAP && power < lastPower * 1.6)) return
    lastHit = now; lastPower = power
    const k = clamp((power - 7) / 60)
    sfx.play(k < 0.3 ? 'hit1' : k < 0.65 ? 'hit2' : 'hit3', { volume: 0.12 + 0.75 * k, rate: 0.9 + Math.random() * 0.2 })
  },

  /** Call every frame. level 0..1 is how fast that rubber spins; the whirr sinks away as they slow down. */
  spin(who: 0 | 1, level: number) {
    levels[who] = clamp(level)
    if (who === 0 || !audible()) return
    quietly(() => { const l = Math.max(levels[0], levels[1]); whirr.drive(l * l * SPIN_VOLUME, 0.8 + 0.4 * l) })
  },

  stopSpins,

  setEnabled(on: boolean) {
    if (enabled === on) return
    enabled = on
    if (!on) {
      stopSpins()
      quietly(() => howls.forEach((h, key) => { if (!/^spin/.test(key)) h.stop() }))
    }
  },
}

if (typeof window !== 'undefined') {
  const gestures = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const
  const unlock = () => {
    // a touch that has only just landed, or Escape, does not count as a gesture yet
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
    unlocked = true
    for (const g of gestures) window.removeEventListener(g, unlock, true)
    quietly(() => {
      Howler.volume(MASTER) // creates the audio context inside the gesture, as Safari requires
      if (Howler.ctx?.state === 'suspended') Howler.ctx.resume().catch(() => {})
    })
  }
  for (const g of gestures) window.addEventListener(g, unlock, true)
  document.addEventListener('visibilitychange', () => {
    if (hidden()) stopSpins()
  })
}
