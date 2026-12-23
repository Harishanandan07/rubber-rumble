/** The rubbers: rounded prisms whose print runs over the edges and down the sides, a pen tip below and a stub above. */
import * as THREE from 'three'
import { eraser, HEX_COLOURS, type EraserBody } from '../data/erasers.ts'
import { tip as tipOf } from '../data/tips.ts'
import { BALOO, KALAM, TAU, againWithFonts, canvasTexture, disposeTree, fitText, material, mesh, rng, shade, type Ctx } from './textures.ts'

export interface EraserModel { group: THREE.Group; setBlur(b: number): void; topY: number; dispose(): void }
export interface EraserBuild { body: string; tip: string; sticker: string; hex?: string }
export const STEM = 1.3
const hexColour = (b: { hex?: string }) => (HEX_COLOURS.find(c => c.id === b.hex) ?? HEX_COLOURS[0]).c
/** the card sleeve, as a fraction of the length */
const SLEEVE: Record<string, [number, number]> = { doms: [.035, .735], apsara: [.035, .735], champ: [.035, .735], camlin: [.035, .735] }

/* ---------- outlines and prisms ---------- */
interface Edge { x: number; z: number; nx: number; nz: number }
/** convex polygon with truly round corners */
function rounded(c: [number, number][], r: number, seg = 5): Edge[] {
  const n = c.length, out: Edge[] = [], N = c.map((p, i) => { const q = c[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l] })
  c.forEach((p, i) => {
    const a = N[(i + n - 1) % n], b = N[i], k = r / (1 + a[0] * b[0] + a[1] * b[1]), cx = p[0] - (a[0] + b[0]) * k, cz = p[1] - (a[1] + b[1]) * k, t0 = Math.atan2(a[1], a[0]); let d = Math.atan2(b[1], b[0]) - t0; if (d < 0) d += TAU
    for (let s = 0; s <= seg; s++) { const t = t0 + d * s / seg, nx = Math.cos(t), nz = Math.sin(t); out.push({ x: cx + nx * r, z: cz + nz * r, nx, nz }) }
  }); return out
}
const rect = (x0: number, x1: number, w: number, r: number) => rounded([[x1, w / 2], [x0, w / 2], [x0, -w / 2], [x1, -w / 2]], r)
const hexagon = (R: number, r: number) => rounded(Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6) * R, Math.sin(i * TAU / 6) * R] as [number, number]), r)
/** hand-cut: a circle taken off in a few dozen little blade strokes */
const handCut = (R: number): Edge[] => Array.from({ length: 72 }, (_, i) => { const t = i / 72 * TAU, r = R * (.975 + .012 * Math.sin(3 * t + 1) + .009 * Math.sin(7 * t) + .006 * Math.sin(17 * t + 2)); return { x: Math.cos(t) * r, z: Math.sin(t) * r, nx: Math.cos(t), nz: Math.sin(t) } })
const outline = (e: EraserBody) => e.shape === 'hex' ? hexagon(e.l / 2, .26) : e.shape === 'round' ? handCut(e.l / 2) : rect(-e.l / 2, e.l / 2, e.w, .32)

/** Stand an outline up as a bevelled prism. UVs are taken straight down from above, so the print's edge colours carry on down the sides. */
function prism(o: Edge[], y0: number, y1: number, v: number, l: number, w: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], n = o.length, rings: [number, number, number][] = [], S = 4
  for (let i = 0; i <= S; i++) { const a = i / S * Math.PI / 2; rings.push([v - v * Math.sin(a), y0 + v - v * Math.cos(a), a - Math.PI / 2]) }
  for (let i = 0; i <= S; i++) { const a = i / S * Math.PI / 2; rings.push([v - v * Math.cos(a), y1 - v + v * Math.sin(a), a]) }
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, k = 1) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(.5 + x * k / l, .5 - z * k / w) }
  for (const [d, y, a] of rings) for (const e of o) put(e.x - e.nx * d, y, e.z - e.nz * d, e.nx * Math.cos(a), Math.sin(a), e.nz * Math.cos(a), .985)
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, d = a + n, c = b + n; idx.push(a, d, b, b, d, c) }
  const mx = (Math.min(...o.map(e => e.x)) + Math.max(...o.map(e => e.x))) / 2
  for (const up of [0, 1]) { const c = pos.length / 3, y = up ? y1 : y0, s = up ? 1 : -1; put(mx, y, 0, 0, s, 0); for (const e of o) put(e.x - e.nx * v, y, e.z - e.nz * v, 0, s, 0); for (let i = 0; i < n; i++) { const a = c + 1 + i, b = c + 1 + (i + 1) % n; up ? idx.push(c, b, a) : idx.push(c, a, b) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g
}

/* ---------- prints ---------- */
type Art = (x: Ctx, w: number, h: number, e: EraserBody, b: { hex?: string }) => void
function speckle(x: Ctx, w: number, h: number, a: number, n = 260) { const R = rng(11); for (let i = 0; i < n; i++) { x.fillStyle = R() < .5 ? `rgba(0,0,0,${a * R()})` : `rgba(255,255,255,${a * 1.6 * R()})`; x.beginPath(); x.arc(R() * w, R() * h, h * (.003 + R() * .008), 0, TAU); x.fill() } }
/** where the card sleeve ends on the bare rubber */
function sleeve(x: Ctx, w: number, h: number, id: string, c: string) { const [a, b] = SLEEVE[id], g = x.createLinearGradient(b * w, 0, b * w + h * .07, 0); g.addColorStop(0, 'rgba(60,50,40,.32)'); g.addColorStop(1, 'rgba(60,50,40,0)'); x.fillStyle = g; x.fillRect(b * w, 0, h * .07, h); x.fillStyle = c; x.fillRect(a * w, 0, (b - a) * w, h); return [a * w, b * w] }
const zap = (x: Ctx, cx: number, cy: number, s: number) => { x.beginPath(); for (const [a, b] of [[.12, -1], [-.52, .12], [-.06, .12], [-.2, 1], [.55, -.22], [.08, -.22], [.42, -1]]) x.lineTo(cx + a * s, cy + b * s); x.closePath() }
const ART: Record<EraserBody['art'], Art> = {
  plain() { /* the base colour is enough */ },
  hex(x, w, h, e, b) {
    const c = hexColour(b), R = w / 2, ap = R * Math.cos(Math.PI / 6), deep = shade(c, -.3)
    x.save(); x.translate(w / 2, h / 2)
    const g = x.createRadialGradient(0, 0, R * .2, 0, 0, R); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f1f2f6'); x.fillStyle = g; x.fillRect(-R, -R, w, h)
    for (let i = 0; i < 6; i++) {
      x.save(); x.rotate((i + .5) * TAU / 6)
      const out = R * .315, inn = R * .215, a = ap * .795
      const trap = () => { x.beginPath(); x.moveTo(ap * 1.3, -out); x.lineTo(ap * .985, -out); x.lineTo(a + R * .02, -inn - R * .012); x.quadraticCurveTo(a, -inn, a, -inn + R * .03); x.lineTo(a, inn - R * .03); x.quadraticCurveTo(a, inn, a + R * .02, inn + R * .012); x.lineTo(ap * .985, out); x.lineTo(ap * 1.3, out); x.closePath() }
      trap(); x.fillStyle = c; x.fill(); x.lineWidth = R * .012; x.strokeStyle = shade(c, -.12); x.globalAlpha = .55; x.stroke(); x.restore()
    }
    x.lineWidth = R * .02; x.strokeStyle = 'rgba(120,125,145,.26)'; x.beginPath(); x.arc(0, 0, R * .655, 0, TAU); x.stroke()
    x.strokeStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(R * .012, R * .016, R * .637, 0, TAU); x.stroke()
    x.save(); x.translate(0, -R * .3); x.rotate(-.075); x.fillStyle = e.accent; x.beginPath(); x.roundRect(-R * .47, -R * .165, R * .94, R * .33, R * .025); x.fill()
    x.fillStyle = '#fff'; x.save(); x.scale(1.28, 1); fitText(x, 'DOMS', 0, 0, R * .32, R * .64, BALOO); x.restore(); x.restore()
    x.fillStyle = deep; fitText(x, 'neon', 0, R * .235, R * .36, R * .9, BALOO, 800, 'italic')
    x.fillStyle = '#1d2a63'; x.save(); x.scale(1.15, 1); fitText(x, 'ERASER', 0, R * .47, R * .165, R * .7, BALOO); x.restore()
    x.restore()
  },
  doms(x, w, h, e) {
    const [a, b] = sleeve(x, w, h, 'doms', e.sleeve), W = b - a, R = rng(21)
    x.save(); x.beginPath(); x.rect(a, 0, W, h); x.clip(); x.strokeStyle = '#8f9bab'; x.lineWidth = h * .011; x.lineCap = 'round'
    for (let i = 0; i < 34; i++) {
      const X = a + R() * W, Y = R() * h, s = h * (.05 + R() * .08), k = i % 5; x.save(); x.translate(X, Y); x.rotate(R() * 3); x.beginPath()
      if (k < 2) { x.arc(0, 0, s, 0, TAU); if (k) { x.moveTo(s * .55, 0); x.arc(0, 0, s * .55, 0, TAU) } }
      else if (k === 2) { x.rect(-s * .8, -s * .5, s * 1.6, s); x.moveTo(-s * .8, 0); x.lineTo(s * .8, 0) }
      else if (k === 3) { x.moveTo(-s, 0); for (let q = 0; q < 5; q++) x.quadraticCurveTo(-s + (q + .5) * s * .4, (q % 2 ? 1 : -1) * s * .5, -s + (q + 1) * s * .4, 0) }
      else { x.moveTo(0, -s); x.lineTo(s * .85, s * .6); x.lineTo(-s * .85, s * .6); x.closePath() }
      x.stroke(); x.restore()
    }
    // plain card at the folds, so no doodle is dragged down the sides
    x.fillStyle = e.sleeve; x.fillRect(a, 0, W, h * .075); x.fillRect(a, h * .925, W, h * .075); x.fillStyle = e.accent; x.fillRect(a, h * .2, W, h * .42)
    x.fillStyle = '#fff'; x.save(); x.translate(a + W * .32, h * .41); x.scale(1.2, 1); fitText(x, 'DOMS', 0, 0, h * .4, W * .46, BALOO); x.restore()
    x.fillStyle = 'rgba(223,227,232,.94)'; x.fillRect(a, h * .7, W, h * .17); x.fillStyle = '#1c2b62'; fitText(x, 'DUST FREE ERASER', a + W / 2, h * .785, h * .15, W * .88, BALOO)
    x.restore()
  },
  apsara(x, w, h, e) {
    const [a, b] = sleeve(x, w, h, 'apsara', e.sleeve), k = a + (b - a) * .6
    x.fillStyle = shade(e.sleeve, -.14); x.beginPath(); x.moveTo(a, 0); x.lineTo(a + h * .5, 0); x.lineTo(a, h * .62); x.fill()
    x.fillStyle = '#17181b'; x.fillRect(k, 0, b - k, h)
    x.fillStyle = e.accent; x.fillRect(a, h * .8, b - a, h * .2)
    x.fillStyle = '#fff'; fitText(x, 'apsara', (a + k) / 2, h * .39, h * .48, (k - a) * .88, BALOO)
    const m = (k + b) / 2 + h * .06; fitText(x, 'non', m, h * .26, h * .25, (b - k) * .66, BALOO, 600); fitText(x, 'dust', m, h * .52, h * .25, (b - k) * .66, BALOO, 600)
    x.fillStyle = '#25330d'; fitText(x, 'for neat & clean erasing', (a + b) / 2, h * .885, h * .125, (b - a) * .9, BALOO, 600)
  },
  nataraj(x, w, h, e) {
    x.fillStyle = e.accent; x.fillRect(0, h * .12, w, h * .42); x.fillStyle = '#fff'; fitText(x, 'NATARAJ', w * .5, h * .33, h * .4, w * .86, BALOO)
    x.fillStyle = e.accent; fitText(x, '621 PLASTO', w * .5, h * .76, h * .24, w * .72, BALOO)
  },
  camlin(x, w, h, e) {
    const [a, b] = sleeve(x, w, h, 'camlin', e.sleeve), W = b - a; x.fillStyle = e.accent; x.fillRect(a, h * .1, W, h * .24); x.fillStyle = '#fff'; fitText(x, 'camlin', a + W * .5, h * .22, h * .22, W * .5, BALOO)
    fitText(x, 'ALL CLEAR', a + W * .5, h * .53, h * .2, W * .8, BALOO); x.fillStyle = '#ffe14a'; fitText(x, 'Exam eraser', a + W * .5, h * .79, h * .22, W * .8, KALAM)
  },
  neon(x, w, h) {
    const c = ['#ff7a1a', '#c8ea2c', '#ff2f8e', '#35b4f2']; x.fillStyle = '#1a1a1c'; x.fillRect(0, 0, w, h)
    c.forEach((k, i) => { x.fillStyle = k; x.fillRect(w * .17 * i - 1, 0, w * .17 + 2, h); x.fillStyle = '#fff'; x.strokeStyle = 'rgba(20,20,28,.4)'; x.lineJoin = 'round'; x.lineWidth = h * .05; const cx = w * .17 * (i + .5); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${h * .44}px ${BALOO}`; x.strokeText('RUSH'[i], cx, h * .53); x.fillText('RUSH'[i], cx, h * .53) })
    x.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 4; i++) x.fillRect(0, h * (.1 + i * .012), w * (.68 - i * .1), h * .005)
    c.forEach((k, i) => { x.fillStyle = k; x.fillRect(w * (.735 + i * .058), h * .82, w * .042, h * .06) })
  },
  classic(x, w, h, e) {
    x.fillStyle = e.accent; x.beginPath(); x.moveTo(w * .71, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w * .62, h); x.fill()
    x.strokeStyle = 'rgba(255,240,230,.35)'; x.lineWidth = h * .012; x.beginPath(); x.moveTo(w * .71, 0); x.lineTo(w * .62, h); x.stroke()
    const R = rng(4); x.fillStyle = 'rgba(255,248,238,.62)'; for (const [y, t] of [[.22, .045], [.78, .045]]) x.fillRect(w * .08, h * y, w * .5, h * t)
    fitText(x, 'SOFT', w * .25, h * .5, h * .36, w * .3, BALOO)
    for (let i = 0; i < 60; i++) { x.fillStyle = e.base; x.globalAlpha = .7; x.beginPath(); x.ellipse(w * (.06 + R() * .53), h * (.18 + R() * .66), h * (.006 + R() * .03), h * (.004 + R() * .012), R() * 3, 0, TAU); x.fill() } x.globalAlpha = 1
  },
  panther(x, w, h, e) {
    x.fillStyle = e.accent; const cx = w * .23, cy = h * .56, s = h * .3
    x.beginPath(); x.moveTo(cx, cy - s * .25); x.bezierCurveTo(cx + s * .75, cy - s * .2, cx + s, cy + s * .85, cx + s * .35, cy + s * .72); x.quadraticCurveTo(cx, cy + s * .58, cx - s * .35, cy + s * .72); x.bezierCurveTo(cx - s, cy + s * .85, cx - s * .75, cy - s * .2, cx, cy - s * .25); x.fill()
    for (const [a, b, r] of [[-.86, -.22, -.4], [-.33, -.78, -.12], [.33, -.78, .12], [.86, -.22, .4]]) { x.beginPath(); x.ellipse(cx + a * s, cy + b * s, s * .21, s * .3, r, 0, TAU); x.fill() }
    fitText(x, 'soft', w * .73, h * .25, h * .4, w * .4, BALOO, 800, 'italic')
  },
  bolt(x, w, h, e) {
    x.fillStyle = 'rgba(255,255,255,.4)'; for (const [a, y, l] of [[.44, .22, .4], [.56, .8, .34], [.07, .86, .16]]) { x.beginPath(); x.roundRect(w * a, h * y, w * l, h * .06, h * .03); x.fill() }
    x.save(); x.translate(w * .25, h * .5); x.rotate(.5); zap(x, 0, 0, h * .46); x.lineJoin = 'round'; x.strokeStyle = '#1d3f74'; x.lineWidth = h * .07; x.stroke(); x.fillStyle = e.accent; x.fill(); x.restore()
  },
  brick(x, w, h, e) {
    speckle(x, w, h, .22, 900); const lines = () => { x.beginPath(); for (const y of [.5, .8]) { x.moveTo(-9, h * y); x.lineTo(w + 9, h * y) } for (const [a, y0, y1] of [[.3, .5, .8], [.7, .5, .8], [.12, .8, 1.1], [.5, .8, 1.1], [.88, .8, 1.1], [.06, -.1, .5], [.94, -.1, .5]]) { x.moveTo(w * a, h * y0); x.lineTo(w * a, h * y1) } }
    lines(); x.strokeStyle = '#d9b49a'; x.lineWidth = h * .034; x.stroke(); x.strokeStyle = 'rgba(80,30,15,.35)'; x.lineWidth = h * .008; x.save(); x.translate(0, h * .02); lines(); x.stroke(); x.restore()
    x.fillStyle = shade(e.base, .3); fitText(x, 'BRICK', w * .5 + h * .012, h * .265 + h * .014, h * .4, w * .72, BALOO); x.fillStyle = shade(e.accent, -.2); fitText(x, 'BRICK', w * .5, h * .265, h * .4, w * .72, BALOO)
  },
  champ(x, w, h, e) {
    const [a, b] = sleeve(x, w, h, 'champ', e.sleeve), W = b - a; x.fillStyle = e.accent
    for (const [q, t] of [[.93, .035], [.86, .035]]) x.fillRect(a + W * q, 0, W * t, h)
    x.fillRect(a, h * .06, W * .86, h * .03); x.fillRect(a, h * .91, W * .86, h * .03)
    const cx = a + W * .27, cy = h * .44, s = h * .29
    x.lineWidth = s * .16; x.strokeStyle = e.accent; for (const k of [-1, 1]) { x.beginPath(); x.ellipse(cx + k * s * .62, cy - s * .38, s * .32, s * .36, 0, 0, TAU); x.stroke() }
    x.beginPath(); x.moveTo(cx - s * .66, cy - s); x.lineTo(cx + s * .66, cy - s); x.bezierCurveTo(cx + s * .66, cy + s * .2, cx + s * .3, cy + s * .35, cx + s * .13, cy + s * .45); x.lineTo(cx + s * .13, cy + s * .75); x.lineTo(cx + s * .5, cy + s * .95); x.lineTo(cx + s * .5, cy + s * 1.15); x.lineTo(cx - s * .5, cy + s * 1.15); x.lineTo(cx - s * .5, cy + s * .95); x.lineTo(cx - s * .13, cy + s * .75); x.lineTo(cx - s * .13, cy + s * .45); x.bezierCurveTo(cx - s * .3, cy + s * .35, cx - s * .66, cy + s * .2, cx - s * .66, cy - s); x.fill()
    x.fillStyle = e.sleeve; fitText(x, '1', cx, cy - s * .38, s * .85, s, BALOO)
    x.fillStyle = '#fff6dc'; fitText(x, 'No.', a + W * .74, h * .3, h * .22, W * .2, BALOO); fitText(x, '1', a + W * .74, h * .62, h * .4, W * .2, BALOO)
  },
  round(x, w, h, e) {
    const cuts = [0, .72, 1.6, 2.32, 3.2, 3.88, 4.78, 5.5].map(a => a + .2); x.fillStyle = '#fff8f8'; x.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i += 2) { x.fillStyle = i % 4 ? e.accent : shade(e.accent, .08); x.beginPath(); x.moveTo(w / 2, h / 2); x.arc(w / 2, h / 2, w, cuts[i], cuts[i + 1]); x.fill() }
    x.strokeStyle = 'rgba(150,40,90,.22)'; x.lineWidth = w * .004; for (const c of cuts) { x.beginPath(); x.moveTo(w / 2, h / 2); x.lineTo(w / 2 + Math.cos(c) * w, h / 2 + Math.sin(c) * w); x.stroke() }
    const R = rng(8); x.strokeStyle = 'rgba(120,30,70,.18)'; for (let i = 0; i < 16; i++) { const a = R() * TAU, r = w * (.38 + R() * .1); x.beginPath(); x.arc(w / 2, h / 2, r, a, a + .12 + R() * .3); x.stroke() }
  },
}
/** middle and half-size of the sticker, as fractions of length and width: never under the stem */
const SPOT: Partial<Record<EraserBody['art'], [number, number, number]>> = { hex: [.825, .485, .088], round: [.76, .52, .15], panther: [.77, .72, .2], nataraj: [.845, .73, .19], brick: [.82, .74, .22], neon: [.845, .46, .29] }
function sticker(x: Ctx, id: string, cx: number, cy: number, s: number) {
  x.save(); x.translate(cx, cy); x.rotate(-.12); x.lineJoin = x.lineCap = 'round'
  if (id === 'star') { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .47 : s, a = i * TAU / 10 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r) } x.closePath(); x.lineWidth = s * .24; x.strokeStyle = '#b3261e'; x.stroke(); x.fillStyle = '#ffc928'; x.fill() }
  else if (id === 'smile') { x.fillStyle = 'rgba(255,255,255,.72)'; x.beginPath(); x.arc(0, 0, s, 0, TAU); x.fill(); x.strokeStyle = x.fillStyle = '#22389c'; x.lineWidth = s * .14; x.stroke(); for (const k of [-1, 1]) { x.beginPath(); x.ellipse(k * s * .34, -s * .25, s * .1, s * .17, 0, 0, TAU); x.fill() } x.beginPath(); x.arc(0, s * .02, s * .55, .35, Math.PI - .35); x.stroke() }
  else if (id === 'king') { x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.roundRect(-s * 1.08, -s, s * 2.16, s * 2, s * .2); x.fill(); x.strokeStyle = x.fillStyle = '#22389c'; x.lineWidth = s * .11; x.beginPath(); for (const [a, b] of [[-.62, 0], [-.75, -.72], [-.3, -.32], [0, -.85], [.3, -.32], [.75, -.72], [.62, 0]]) x.lineTo(a * s, b * s); x.closePath(); x.stroke(); fitText(x, 'KING', 0, s * .5, s * .8, s * 1.8, KALAM, 700) }
  else if (id === 'bolt') { zap(x, 0, 0, s); x.strokeStyle = '#26262b'; x.lineWidth = s * .26; x.stroke(); x.fillStyle = '#ffd928'; x.fill() }
  else if (id === 'label') { x.fillStyle = '#fffdf6'; x.beginPath(); x.roundRect(-s * 1.05, -s * .72, s * 2.1, s * 1.44, s * .14); x.fill(); x.strokeStyle = '#c62c39'; x.lineWidth = s * .09; x.stroke(); x.fillStyle = '#22389c'; fitText(x, 'My name', 0, -s * .2, s * .5, s * 1.75, KALAM, 700); fitText(x, 'VIII B', 0, s * .32, s * .46, s * 1.7, KALAM, 700) }
  else if (id === 'cricket') { const g = x.createRadialGradient(-s * .3, -s * .35, s * .1, 0, 0, s); g.addColorStop(0, '#dd4a3e'); g.addColorStop(1, '#961d1a'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, s, 0, TAU); x.fill(); x.strokeStyle = '#fbeedd'; x.lineWidth = s * .08; for (const k of [-1, 1]) { x.setLineDash([s * .13, s * .12]); x.beginPath(); x.moveTo(k * s * .2, -s * .93); x.quadraticCurveTo(k * s * .06, 0, k * s * .2, s * .93); x.stroke() } }
  x.restore()
}
/** the print seen from above, right to the edges of the w x h box (not cut to shape) */
export function drawTop(ctx: Ctx, body: string | EraserBody, w: number, h: number, build: { sticker?: string; hex?: string } = {}) {
  const e = typeof body === 'string' ? eraser(body) : body
  ctx.save(); ctx.fillStyle = e.base; ctx.fillRect(0, 0, w, h); ART[e.art](ctx, w, h, e, build); speckle(ctx, w, h, .035)
  if (build.sticker && build.sticker !== 'none') { const [a, b, s] = SPOT[e.art] ?? [.865, .5, .24]; sticker(ctx, build.sticker, a * w, b * h, Math.min(s * h, w * .13)) }
  ctx.restore()
}
/** trace the rubber's outline on a w x h box */
function trace(x: Ctx, e: EraserBody, w: number, h: number) { x.beginPath(); for (const p of outline(e)) x.lineTo((p.x / e.l + .5) * w, (p.z / e.w + .5) * h); x.closePath() }
/** Square, transparent px x px canvas for menus. px is in real canvas pixels: ask for twice the CSS size on sharp screens. */
export function eraserThumb(build: { body: string; tip?: string; sticker?: string; hex?: string }, px = 96): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = px
  const x = c.getContext('2d')!, e = eraser(build.body), a = e.shape === 'block' ? -.2 : 0, k = px * .94 / 6.1, w = e.l * k, h = e.w * k, d = e.h * k * .3
  // drawn whole first, then cut out in one go, so no under-colour bleeds at the soft edges
  const flat = document.createElement('canvas'), K = 2; flat.width = Math.ceil(w * K); flat.height = Math.ceil(h * K); const fx = flat.getContext('2d')!
  const stamp = (b: { sticker?: string; hex?: string }) => { drawTop(fx, e, flat.width, flat.height, b); return () => x.drawImage(flat, 0, 0, w, h) }
  const paint = () => {
    x.clearRect(0, 0, px, px)
    const put = (dy: number, f: () => void) => { x.save(); x.translate(px / 2, px / 2 - d / 2 + dy); x.rotate(a); x.translate(-w / 2, -h / 2); trace(x, e, w, h); x.clip(); f(); x.restore() }
    const side = stamp({ hex: build.hex }); for (let i = d; i > 0; i -= .5) put(i, side)
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(40,28,40,.27)'; x.fillRect(0, 0, px, px); x.globalCompositeOperation = 'source-over'
    put(0, stamp(build))
    x.save(); x.translate(px / 2, px / 2 - d / 2); x.rotate(a); x.translate(-w / 2, -h / 2); trace(x, e, w, h); x.strokeStyle = 'rgba(50,40,50,.28)'; x.lineWidth = Math.max(1, px / 110); x.stroke(); x.restore()
  }
  paint(); againWithFonts(paint); return c
}

/* ---------- rotational blur ---------- */
/** the print averaged over a full turn: colour and coverage at every radius */
function sweep(e: EraserBody, build: EraserBuild, R: number, n = 96) {
  const K = 34, w = Math.round(e.l * K), h = Math.round(e.w * K), c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!; trace(x, e, w, h); x.clip(); drawTop(x, e, w, h, build)
  const d = x.getImageData(0, 0, w, h).data, out: number[][] = [], A = 240
  for (let i = 0; i < n; i++) {
    const r = (i + .5) / n * R, s = [0, 0, 0, 0]
    for (let j = 0; j < A; j++) { const t = j / A * TAU, X = Math.floor(w / 2 + Math.cos(t) * r * K), Y = Math.floor(h / 2 + Math.sin(t) * r * K); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = (Y * w + X) * 4, a = d[q + 3]; for (let k = 0; k < 3; k++) s[k] += d[q + k] * a; s[3] += a }
    out.push(s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3], s[3] / A] : [255, 255, 255, 0])
  }
  return out
}

/* ---------- the model ---------- */
const dust = '#b3aa9b'
export function makeEraser(build: EraserBuild, opts: { blur?: boolean; withTip?: boolean; ghost?: boolean } = {}): EraserModel {
  const { blur = true, withTip = true, ghost = false } = opts
  const e = eraser(build.body), t = tipOf(build.tip), group = new THREE.Group(), y = withTip ? t.len : 0, o = outline(e), card = SLEEVE[e.art]
  const map = ghost ? null : canvasTexture(Math.round(e.l * 128), Math.round(e.w * 128), (x, w, h) => drawTop(x, e, w, h, build))
  const skin = ghost ? material(dust, { roughness: 1 }) : new THREE.MeshStandardMaterial({ map, roughness: .62 })
  const solid = [mesh(prism(o, y, y + e.h, e.shape === 'block' ? .15 : .13, e.l, e.w), skin, [0, 0, 0], group)]
  if (card) { const lift = .035; solid.push(mesh(prism(rect((card[0] - .5) * e.l, (card[1] - .5) * e.l, e.w + lift * 2, .22), y - lift, y + e.h + lift, .1, e.l, e.w + lift * 2), skin, [0, 0, 0], group)) }
  const top = y + e.h + (card ? .035 : 0)
  if (withTip) {
    // two-colour lathe: the writing point, then the barrel it was pulled from
    const cut = t.len * .34, P = t.profile, pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)], cols: string[] = [t.tipColor]
    P.forEach(([r, h], i) => {
      if (i && P[i - 1][1] < cut && h >= cut) { const [r0, h0] = P[i - 1], rr = r0 + (r - r0) * (cut - h0) / (h - h0); pts.push(new THREE.Vector2(rr, cut), new THREE.Vector2(rr, cut)); cols.push(t.tipColor, t.color) }
      pts.push(new THREE.Vector2(r, h)); cols.push(h < cut ? t.tipColor : t.color)
    })
    const g = new THREE.LatheGeometry(pts, 24), n = pts.length, cc = new Float32Array(g.attributes.position.count * 3), C = new THREE.Color()
    for (let i = 0; i < cc.length / 3; i++) C.set(ghost ? dust : cols[i % n]).toArray(cc, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3))
    const shiny = { roughness: t.metal ? .3 : .42, metalness: t.metal && !ghost ? .35 : 0 }
    mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...shiny }), [0, 0, 0], group)
    mesh(new THREE.LatheGeometry([[.2, -.05], [.2, STEM - .1], [.15, STEM - .02], [0, STEM]].map(p => new THREE.Vector2(...p as [number, number])), 16), material(ghost ? dust : t.color, shiny), [0, top, 0], group)
  }
  let setBlur = (_: number) => {}
  if (blur && !ghost) {
    const rad = Math.max(...o.map(p => Math.hypot(p.x, p.z))), core = Math.min(...o.map(p => p.x * p.nx + p.z * p.nz)) - .03
    let rim = new THREE.Color(e.base), cover = .5
    const size = 256, disc = canvasTexture(size, size, x => {
      const prof = sweep(e, build, rad), im = x.createImageData(size, size), s = [0, 0, 0, 0, 0]
      for (let Y = 0; Y < size; Y++) for (let X = 0; X < size; X++) {
        const f = Math.max(0, Math.hypot(X + .5 - size / 2, Y + .5 - size / 2) / (size / 2) * prof.length - .5), i = Math.min(prof.length - 1, Math.floor(f)), a = prof[i], b = prof[i + 1] ?? [a[0], a[1], a[2], 0], k = Math.min(1, f - i), q = (Y * size + X) * 4
        for (let c = 0; c < 3; c++) im.data[q + c] = a[c] + (b[c] - a[c]) * k; im.data[q + 3] = a[3] + (b[3] - a[3]) * k
      }
      x.putImageData(im, 0, 0)
      prof.forEach((p, i) => { if ((i + .5) / prof.length * rad > core * .93) { for (let c = 0; c < 3; c++) s[c] += p[c] * p[3]; s[3] += p[3]; s[4]++ } })
      if (s[3]) { rim = new THREE.Color().setRGB(s[0] / s[3] / 255, s[1] / s[3] / 255, s[2] / s[3] / 255, THREE.SRGBColorSpace); cover = s[3] / s[4] / 255 }
    })
    const inner = mesh(new THREE.CylinderGeometry(core, core, e.h - .06, 48), new THREE.MeshStandardMaterial({ color: rim, roughness: .7 }), [0, y + e.h / 2, 0], group)
    const veil = new THREE.MeshStandardMaterial({ color: rim, roughness: .7, transparent: true, depthWrite: false })
    const swept = mesh(new THREE.LatheGeometry([[rad - .14, 0], [rad - .03, .05], [rad, .16], [rad, e.h - .16], [rad - .03, e.h - .05], [rad - .14, e.h]].map(p => new THREE.Vector2(...p as [number, number])), 56), veil, [0, y, 0], group)
    const face = mesh(new THREE.CircleGeometry(rad, 56), new THREE.MeshStandardMaterial({ map: disc, roughness: .66, transparent: true, depthWrite: false, shadowSide: THREE.FrontSide }), [0, top + .012, 0], group, [-Math.PI / 2, 0, 0])
    swept.renderOrder = 2; face.renderOrder = 3; swept.castShadow = swept.receiveShadow = false // the disc throws the shadow: a full round one
    const film = Math.min(.92, .1 + cover * .8), extra = [inner, swept, face]
    let was = -1
    setBlur = b => {
      b = Math.max(0, Math.min(1, b)); if (b === was) return; was = b
      const on = b > .004, k = b * b * (3 - 2 * b); for (const m of extra) m.visible = on
      face.castShadow = b > .5; (face.material as THREE.Material).opacity = k; veil.opacity = k * film
      if (skin.transparent !== on) { skin.transparent = on; skin.needsUpdate = true }
      skin.opacity = 1 - k; skin.depthWrite = b < .5; for (const m of solid) { m.visible = k < .995; m.castShadow = b < .75; m.renderOrder = on ? 1 : 0 }
    }
    setBlur(0)
  }
  return { group, setBlur, topY: withTip ? top + STEM : top, dispose() { group.removeFromParent(); disposeTree(group) } }
}

/** The clear hexagon case the Neon Hex is sold in. Origin at its underside; the rubber sits at y = .12. */
export function makeHexCase(): THREE.Group {
  const g = new THREE.Group(), R = 2.95, H = 1.75
  const clear = new THREE.MeshStandardMaterial({ color: '#dcefff', transparent: true, opacity: .2, roughness: .12, depthWrite: false, side: THREE.DoubleSide }), rim = new THREE.MeshStandardMaterial({ color: '#e6f3ff', transparent: true, opacity: .55, roughness: .15, depthWrite: false })
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0, order = 4) => { const o = mesh(geo, m, [0, y, 0], g); o.castShadow = false; o.receiveShadow = false; o.renderOrder = order; return o }
  put(prism(hexagon(R, .35), 0, H, .1, R * 2, R * 2), clear)
  const ring = (y: number, a: number, b: number, d: number) => { const s = new THREE.Shape(hexagon(a, .35).map(p => new THREE.Vector2(p.x, p.z))); s.holes.push(new THREE.Path(hexagon(b, .3).map(p => new THREE.Vector2(p.x, p.z)))); const q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); q.rotateX(-Math.PI / 2); put(q, rim, y, 5) }
  ring(.02, R + .02, R - .09, .07); ring(H * .58, R + .07, R - .03, .09); ring(H - .08, R + .02, R - .09, .07)
  // hinge at the back, press tab at the front
  const ap = R * .866; const tab = put(new THREE.BoxGeometry(1.5, .12, .55), rim, H * .6, 5); tab.position.z = ap + .27
  const hinge = put(new THREE.CylinderGeometry(.11, .11, 2.1, 10), rim, H * .6, 5); hinge.position.z = -ap - .1; hinge.rotation.z = Math.PI / 2
  return g
}
