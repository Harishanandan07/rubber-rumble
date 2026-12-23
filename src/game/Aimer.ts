/** Pulling your own rubber back and letting go: the same in every kind of battle. */
import { useGame } from '../stores/gameStore.ts'
import { START, type Launch } from './physics/BattleSim.ts'
export const MAX_DRAG = 15, /** rounds needed to win a match */ WINS = 3, RPM = 9.55
export const AIM = 'Hold your rubber, pull back, let go. Press R to change spin direction.'
export type Fx = { type: 'flick'; who: 0 | 1; power: number } | { type: 'hit'; power: number; x: number; z: number } | { type: 'wall'; power: number } | { type: 'fall' | 'topple'; who: 0 | 1 } | { type: 'round'; winner: 0 | 1 | -1 } | { type: 'match'; won: boolean }
/** what the scene needs to know about one rubber */
export interface Seen { readonly pos: { x: number; y: number; z: number }; readonly body: { rotation(): { x: number; y: number; z: number; w: number } }; readonly spin: number; readonly state: 'held' | 'spinning' | 'stopped' | 'out' }
export abstract class Aimer {
  /** 'wait' = you have let go and your friend has not */
  phase: 'aim' | 'wait' | 'fight' | 'between' = 'aim'; score: [number, number] = [0, 0]; round = 1; dir: 1 | -1 = 1
  /** current drag, in desk units, from the rubber to the pointer */ aim: { x: number; z: number } | null = null
  abstract launch(l: Launch): void
  flipSpin() { if (this.phase !== 'aim') return; this.dir = -this.dir as 1 | -1; const d = useGame.getState().hud.dirs; useGame.getState().setHud({ dirs: [this.dir, d[1]] }) }
  /** pointer position on the desk */
  drag(x: number, z: number) {
    if (this.phase !== 'aim') return
    const dx = x - START[0][0], dz = z - START[0][1], d = Math.hypot(dx, dz), k = d > MAX_DRAG ? MAX_DRAG / d : 1
    this.aim = { x: dx * k, z: dz * k }; useGame.getState().setHud({ aiming: true, power: Math.min(1, d / MAX_DRAG) })
  }
  cancel() { this.aim = null; useGame.getState().setHud({ aiming: false, power: 0 }) }
  release() {
    if (this.phase !== 'aim' || !this.aim) return
    const { x, z } = this.aim, power = Math.hypot(x, z) / MAX_DRAG
    if (power < .1) { this.cancel(); useGame.getState().setHud({ message: 'Pull back further' }); return }
    this.launch({ angle: Math.atan2(-z, -x), power, dir: this.dir })
  }
  protected showSpin(seen: readonly Seen[], time: number) {
    const st = (i: number) => { const s = seen[i].state; return s === 'held' ? 'ready' as const : s }, sp = seen.map(s => s.state === 'spinning' ? Math.abs(s.spin) : 0), r = (n: number) => Math.round(n * RPM / 10) * 10
    useGame.getState().setHud({ time, rpm: [r(sp[0]), r(sp[1])], level: [Math.min(1, sp[0] / 120), Math.min(1, sp[1] / 120)], status: [st(0), st(1)] })
  }
}
