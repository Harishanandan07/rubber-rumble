/** Stat bars, worked out from the same numbers BattleSim uses. */
import { ERASERS, eraser, type EraserBody } from '../data/erasers'
import { TIPS, tip, type Tip } from '../data/tips'
type Fn = (e: EraserBody, t: Tip) => number
const PARTS: { name: string; f: Fn }[] = [
  { name: 'Weight', f: e => e.mass },
  /* light rubbers leave the finger faster, slippery tips keep the pace */
  { name: 'Speed', f: (e, t) => Math.pow(13 / e.mass, .35) * Math.exp(-.05 * t.friction) },
  { name: 'Stability', f: (_, t) => t.stability },
  { name: 'Attack', f: (e, t) => e.edge + t.run / 30 },
  { name: 'Stamina', f: (e, t) => -Math.max(.8, t.friction + e.drag) },
  { name: 'Grip', f: e => e.grip }]
const RANGE = PARTS.map(p => { const all = ERASERS.flatMap(e => TIPS.map(t => p.f(e, t))); return [Math.min(...all), Math.max(...all)] })
export const handling = (b: { body: string; tip: string }) => PARTS.map((p, i) => {
  const [lo, hi] = RANGE[i], out = 1 + Math.round(9 * (p.f(eraser(b.body), tip(b.tip)) - lo) / (hi - lo || 1))
  return { name: p.name, out }
})
