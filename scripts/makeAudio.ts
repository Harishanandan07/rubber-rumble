/**
 * Synthesises every sound in the game into public/audio (mono, 16-bit, 22050 Hz).
 * Run with `npm run audio`. No dependencies; seeded noise, so the output is identical every run.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 22050
const TAU = Math.PI * 2
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio')

type Buf = Float64Array
type Rng = () => number
/** constant, or a function of time in seconds */
type Curve = number | ((t: number) => number)

// ---------------------------------------------------------------- toolkit

const secs = (s: number): Buf => new Float64Array(Math.round(s * SR))
const at = (c: Curve, t: number) => (typeof c === 'number' ? c : c(t))
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const range = (r: Rng, a: number, b: number) => a + (b - a) * r()

function noise(seconds: number, r: Rng): Buf {
  const b = secs(seconds)
  for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1
  return b
}

/** RBJ biquad. With `loop` the buffer is filtered twice and the settled second pass kept, so the ends still meet. */
function filter(x: Buf, type: 'lp' | 'hp' | 'bp', freq: Curve, q = 0.707, loop = false): Buf {
  const y = new Float64Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0
  for (let pass = loop ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < x.length; i++) {
      if (i % 32 === 0) {
        const w = (TAU * clamp(at(freq, i / SR), 10, SR * 0.47)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al
        if (type === 'lp') { b1 = (1 - c) / a0; b0 = b2 = b1 / 2 }
        else if (type === 'hp') { b1 = -(1 + c) / a0; b0 = b2 = -b1 / 2 }
        else { b0 = al / a0; b1 = 0; b2 = -b0 }
        a1 = (-2 * c) / a0; a2 = (1 - al) / a0
      }
      const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v
    }
  }
  return y
}

/** Mix src into out at t0. With `wrap`, whatever runs past the end comes back in at the start. */
function mix(out: Buf, src: Buf, t0 = 0, gain: Curve = 1, wrap = false) {
  const o = Math.round(t0 * SR), n = out.length
  for (let i = 0; i < src.length; i++) {
    let j = o + i
    if (wrap) j = ((j % n) + n) % n
    else if (j < 0 || j >= n) continue
    out[j] += src[i] * at(gain, i / SR)
  }
}

/** Struck-object resonances: [Hz, time to fall by 60 dB, level]. Sines start at zero, so there is no click. */
function strike(out: Buf, t0: number, modes: number[][], gain = 1, attack = 0.0008) {
  const start = Math.round(t0 * SR)
  for (const [f, t60, amp] of modes) {
    const n = Math.min(out.length - start, Math.round(t60 * 1.2 * SR))
    for (let i = 0; i < n; i++) {
      const t = i / SR
      out[start + i] += Math.sin(TAU * f * t) * amp * gain * Math.exp((-6.9 * t) / t60) * (1 - Math.exp(-t / attack))
    }
  }
}

/** Short filtered noise with a fast rise and exponential fall. */
function puff(out: Buf, r: Rng, t0: number, dur: number, type: 'lp' | 'hp' | 'bp', freq: Curve, q: number, gain: number, attack = 0.001) {
  mix(out, filter(noise(dur, r), type, freq, q), t0, t => gain * (1 - Math.exp(-t / attack)) * Math.exp((-6 * t) / dur) * (1 - smooth(dur * 0.8, dur, t)))
}

/** Soft low body whose pitch sags as the material gives way. */
function thud(out: Buf, t0: number, from: number, to: number, t60: number, gain: number, attack = 0.002) {
  const start = Math.round(t0 * SR), n = Math.min(out.length - start, Math.round(t60 * 1.2 * SR))
  let ph = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    ph += (TAU * (to + (from - to) * Math.exp((-9 * t) / t60))) / SR
    out[start + i] += Math.sin(ph) * gain * Math.exp((-6.9 * t) / t60) * (1 - Math.exp(-t / attack))
  }
}

/** Sparse-tap room: bare plaster walls, dulled. */
function room(x: Buf, r: Rng, wet: number, length = 0.3, tone = 2200, loop = false): Buf {
  const dull = filter(x, 'lp', tone, 0.6, loop), out = Float64Array.from(x), taps = 70
  for (let k = 0; k < taps; k++) {
    const t = 0.006 + length * ((k + r()) / taps)
    mix(out, dull, t, ((r() < 0.5 ? -1 : 1) * wet * Math.exp((-4.5 * t) / length)) / Math.sqrt(taps / 9), loop)
  }
  return out
}

// ---------------------------------------------------------------- finishing

function peakTo(x: Buf, peak: number): Buf {
  let m = 0
  for (const v of x) m = Math.max(m, Math.abs(v))
  return x.map(v => (v * peak) / m)
}
/** One-shots: remove rumble, fade both ends to true zero, and cancel DC without lifting the ends. */
function oneShot(x: Buf, peak: number, fadeOut = 0.05, fadeIn = 0.001): Buf {
  const y = filter(x, 'hp', 38), n = y.length, w = new Float64Array(n), last = (n - 1) / SR
  let sum = 0, sw = 0
  for (let i = 0; i < n; i++) { w[i] = smooth(0, fadeIn, i / SR) * smooth(0, fadeOut, last - i / SR); y[i] *= w[i]; sum += y[i]; sw += w[i] }
  for (let i = 0; i < n; i++) y[i] -= (w[i] * sum) / sw
  return peakTo(y, peak)
}
/** Loops: everything is already circular. Start at a quiet, near-zero spot so resampling in the browser cannot tick. */
function loop(x: Buf, peak: number): Buf {
  const y = filter(x, 'hp', 38, 0.707, true), n = y.length
  const mean = y.reduce((a, b) => a + b, 0) / n
  let best = 0, score = Infinity
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let k = -6; k <= 6 && s < score; k++) s += Math.abs(y[(i + k + n) % n] - mean)
    if (s < score) { score = s; best = i }
  }
  return peakTo(y.map((_, i) => y[(i + best) % n] - mean), peak)
}
function wav(x: Buf): Buffer {
  const b = Buffer.alloc(44 + x.length * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40)
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(clamp(x[i], -1, 1) * 32767), 44 + i * 2)
  return b
}

// ---------------------------------------------------------------- shared pieces

/** One contact of a small rubber on the desk. `size` 0..1 is how heavy it is. */
function rubberTap(out: Buf, r: Rng, t: number, size: number, gain: number) {
  const k = range(r, 0.92, 1.1)
  thud(out, t, 260 * k, 150 * k, lerp(0.05, 0.1, size), gain)
  strike(out, t, [[470 * k, 0.06, 0.3], [820 * k, 0.045, 0.2], [1390 * k, 0.03, 0.12]], gain)
  puff(out, r, t, 0.025, 'lp', 1500, 0.7, gain * 0.35)
}
/** Metal ring of a coin plus the wood under it. */
function coinTap(out: Buf, r: Rng, t: number, pitch: number, gain: number, ring: number) {
  strike(out, t, [[3150, 1, 0.5], [4870, 0.8, 0.4], [6620, 0.55, 0.28], [8350, 0.35, 0.14]].map(([f, d, a]) => [f * pitch * range(r, 0.997, 1.003), d * ring, a]), gain)
  strike(out, t, [[390, 0.06, 0.6], [910, 0.04, 0.4]], gain)
  puff(out, r, t, 0.012, 'bp', 2600, 0.8, gain * 0.5, 0.0005)
}
function hit(seed: number, dur: number, low: number, soft: number, knock: number): Buf {
  const r = seeded(seed), o = secs(dur)
  thud(o, 0, low * 1.9, low, dur * 0.75, 1, soft)
  thud(o, 0, low * 3.1, low * 2.2, dur * 0.4, 0.45, soft)
  puff(o, r, 0, 0.05, 'lp', 650, 0.7, 0.9, soft)
  strike(o, 0.002, [[430, 0.09, 0.5], [760, 0.07, 0.32], [1240, 0.045, 0.2]], knock)
  return o
}

// ---------------------------------------------------------------- sounds

const sounds: Record<string, () => Buf> = {
  flick() {
    const r = seeded(11), o = secs(0.42)
    puff(o, r, 0, 0.03, 'bp', 1900, 1.1, 1.5, 0.0006)
    strike(o, 0, [[1650, 0.03, 0.35], [2700, 0.02, 0.2], [240, 0.06, 0.5]])
    // the rubber's corners brushing the air as it starts to turn
    let ph = 0
    const whirr = filter(noise(0.37, r), 'bp', t => 950 - 900 * t, 1.6)
    for (let i = 0; i < whirr.length; i++) { const t = i / SR; ph += (TAU * lerp(24, 44, smooth(0, 0.3, t))) / SR; whirr[i] *= (0.35 + 0.65 * (0.5 - 0.5 * Math.cos(ph)) ** 1.5) * smooth(0, 0.05, t) * Math.exp(-7 * t) }
    mix(o, whirr, 0.035, 0.75)
    return oneShot(o, 0.55, 0.1)
  },
  hit1: () => oneShot(hit(21, 0.2, 118, 0.0028, 0.22), 0.5, 0.05),
  hit2: () => oneShot(hit(22, 0.25, 100, 0.002, 0.34), 0.65, 0.06),
  hit3: () => oneShot(hit(23, 0.32, 84, 0.0014, 0.5), 0.8, 0.08),
  wall() {
    const r = seeded(31), o = secs(0.28)
    thud(o, 0, 330, 190, 0.1, 0.7, 0.0015)
    strike(o, 0, [[590, 0.13, 0.55], [1080, 0.1, 0.4], [1810, 0.07, 0.24], [2900, 0.04, 0.1]])
    puff(o, r, 0, 0.025, 'lp', 1800, 0.7, 0.5)
    // the ruler chatters once against the desk
    strike(o, 0.043, [[640, 0.06, 0.16], [1150, 0.05, 0.12]])
    return oneShot(o, 0.55, 0.06)
  },
  topple() {
    const r = seeded(51), o = secs(0.9)
    let t = 0.004, gap = 0.17, g = 1
    while (gap > 0.018) { rubberTap(o, r, t, g, g * range(r, 0.8, 1)); t += gap * range(r, 0.9, 1.1); gap *= 0.78; g *= 0.83 }
    const slide = filter(noise(0.3, r), 'bp', 1100, 0.9)
    mix(o, slide, 0.02, x => 0.16 * smooth(0, 0.08, x) * (1 - smooth(0.12, 0.3, x)))
    return oneShot(room(o, r, 0.18, 0.2), 0.6, 0.2)
  },
  fall() {
    const r = seeded(61), o = secs(1.45), n = noise(0.55, r)
    const env = (t: number) => Math.sin(Math.PI * clamp(t / 0.55)) ** 2
    mix(o, filter(n, 'bp', t => 420 + 900 * Math.sin(Math.PI * clamp(t / 0.55)), 1.3), 0, t => 1.1 * env(t))
    const floor = secs(1.45)
    for (const [t, g] of [[0.63, 1], [0.86, 0.5], [1.0, 0.26], [1.085, 0.13], [1.135, 0.06]]) rubberTap(floor, r, t, 1, g)
    mix(o, room(filter(floor, 'lp', 1100), r, 0.7, 0.4, 1000), 0, 0.55)
    return oneShot(o, 0.5, 0.2, 0.02)
  },
  // just moving air: no grit, no hum, no flutter
  spin() {
    const L = 4, r = seeded(71)
    return loop(filter(filter(noise(L, r), 'bp', 260, 0.7, true), 'lp', 480, 0.7, true), 0.4)
  },
  bell() {
    const r = seeded(91), o = secs(3.3), f = 1180
    const parts = [[0.5, 1.3, 0.16], [1, 2.1, 0.7], [1.004, 2.0, 0.4], [1.21, 1.5, 0.28], [1.506, 1.2, 0.25], [2.01, 1.1, 0.4], [2.018, 1.0, 0.25], [2.62, 0.7, 0.24], [3.03, 0.5, 0.2], [4.17, 0.3, 0.14], [5.4, 0.18, 0.08]]
    for (const [t, g] of [[0.003, 0.8]]) {
      strike(o, t, parts.map(([m, d, a]) => [m * f, d * 1.25, a * range(r, 0.8, 1.15)]), g, 0.0006)
      puff(o, r, t, 0.012, 'bp', 3400, 0.8, 0.6 * g, 0.0004)
    }
    return oneShot(filter(room(o, r, 0.3, 0.4, 2800), 'lp', 2600), 0.35, 0.7)
  },
  page() {
    const r = seeded(101), o = secs(0.62), n = filter(noise(0.62, r), 'bp', t => 1500 + 1700 * smooth(0, 0.4, t), 0.8)
    // crinkle: random short gusts along the sweep of the sheet
    const g = secs(0.62)
    for (let k = 0; k < 34; k++) { const w = range(r, 0.008, 0.03), a = range(r, 0.2, 0.6); mix(g, secs(w).fill(1), r() * 0.4, t => a * Math.sin((Math.PI * t) / w) ** 2) }
    for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = n[i] * (0.3 + g[i]) * smooth(0, 0.12, t) * (1 - smooth(0.3, 0.46, t)) }
    puff(o, r, 0.4, 0.12, 'bp', 1100, 0.7, 0.9, 0.006)
    return oneShot(o, 0.4, 0.1, 0.006)
  },
  tap() {
    const r = seeded(121), o = secs(0.12)
    strike(o, 0, [[420, 0.05, 0.8], [880, 0.03, 0.3]], 1, 0.0015)
    puff(o, r, 0, 0.012, 'lp', 1200, 0.7, 0.3, 0.001)
    return oneShot(o, 0.3, 0.04, 0.001)
  },
  coin() {
    const r = seeded(131), o = secs(0.95)
    for (const [t, p, g] of [[0.002, 1, 0.9], [0.115, 1, 0.42], [0.185, 1, 0.22], [0.26, 1.13, 0.8], [0.355, 1.13, 0.36], [0.415, 1.13, 0.2], [0.455, 1.13, 0.12], [0.485, 1.13, 0.07]]) coinTap(o, r, t, p, g, 0.38)
    return oneShot(filter(room(o, r, 0.15, 0.2, 4000), 'lp', 3600), 0.22, 0.25)
  },
  buy() {
    // a coin pushed across the shop counter, then the thing set down
    const r = seeded(141), o = secs(0.95)
    coinTap(o, r, 0.002, 0.94, 0.7, 0.3); coinTap(o, r, 0.075, 0.94, 0.25, 0.25)
    mix(o, filter(noise(0.3, r), 'bp', t => 1500 + 1800 * t, 1.2), 0.14, t => 0.42 * Math.sin((Math.PI * t) / 0.3) ** 2)
    thud(o, 0.5, 230, 128, 0.16, 0.95); strike(o, 0.5, [[410, 0.12, 0.4], [720, 0.08, 0.25], [1190, 0.05, 0.12]]); puff(o, r, 0.5, 0.04, 'lp', 900, 0.7, 0.6)
    return oneShot(filter(room(o, r, 0.2, 0.22), 'lp', 3600), 0.28, 0.2)
  },
  // two and three soft wooden notes, no voices
  win() {
    const o = secs(1.1)
    for (const [t, f] of [[0, 392], [0.11, 494], [0.22, 587]]) strike(o, t, [[f, 0.55, 0.8], [f * 2, 0.18, 0.12]], 1, 0.006)
    return oneShot(filter(o, 'lp', 1800), 0.4, 0.3)
  },
  lose() {
    const o = secs(0.9)
    for (const [t, f] of [[0, 330], [0.16, 262]]) strike(o, t, [[f, 0.45, 0.8], [f * 2, 0.14, 0.1]], 1, 0.008)
    return oneShot(filter(o, 'lp', 1400), 0.35, 0.3)
  },
}

mkdirSync(OUT, { recursive: true })
let total = 0
for (const [name, make] of Object.entries(sounds)) {
  const file = wav(make())
  writeFileSync(join(OUT, `${name}.wav`), file)
  total += file.length
  console.log(`${name.padEnd(10)}${((file.length - 44) / 2 / SR).toFixed(2)} s  ${(file.length / 1024).toFixed(1)} KB`)
}
console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB`)
