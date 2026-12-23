/** Three classmates who think differently, not three strengths of the same shot. */
import { START, type Launch } from '../physics/BattleSim.ts'
import type { Mode, Opponent } from '../../data/opponents.ts'
export interface LaunchView { mode: Mode; playerDir: 1 | -1; playerPos: { x: number; z: number }; playerVel: { x: number; z: number }; rng: () => number; /** matches you have already won against them */ beaten?: number }
export interface AiLaunch extends Launch { fumble?: boolean }

/** they learn: every match you win off someone makes them sharper, up to five times */
export const sharpness = (beaten: number, start = 0) => start + (1 - start) * Math.min(5, beaten) / 5
const START_AT = { arjun: .55, karthik: 0, vicky: 0 }
/** wrist strength in [Knockout, Last Spin]; you are 1 */
export const TUNE = { arjun: [.92, 1.08], karthik: [.76, 1.18], vicky: [1.02, 1.17], learn: .15, /** Vicky in Knockout: power, and how often he spins the same way as you */ vp: .55, vs: 0 }

/** seconds each one waits after you let go */
export const reaction = (o: Opponent, rng: () => number) => o.id === 'arjun' ? .12 + rng() * .2 : o.id === 'karthik' ? .1 : .06

export function decideLaunch(o: Opponent, v: LaunchView): AiLaunch {
  const [x, z] = START[1], { rng } = v, k = sharpness(v.beaten ?? 0, START_AT[o.id]), wrist = TUNE[o.id][v.mode === 'knockout' ? 0 : 1] + TUNE.learn * k
  const at = (tx: number, tz: number) => Math.atan2(tz - z, tx - x), flip = (): 1 | -1 => rng() < .5 ? 1 : -1
  if (o.id === 'arjun') {
    const fumble = rng() < .1 * (1 - k)
    return { angle: at(0, 0) + (rng() - .5) * (1 - .7 * k), power: fumble ? .1 : .4 + rng() * .4, dir: flip(), fumble, wrist }
  }
  if (o.id === 'karthik') {
    /* sees which way you spun it and usually picks the opposite, so he can feed on your spin from the middle */
    const dir = (rng() < (v.mode === 'knockout' ? .8 : .45) ? -v.playerDir : v.playerDir) as 1 | -1
    return v.mode === 'knockout' ? { angle: at(0, 0) + (rng() - .5) * .16, power: .34 + rng() * .1, dir, wrist }
      : { angle: at(0, 0) + .45 * flip() + (rng() - .5) * .15, power: .5 + rng() * .12, dir, wrist }
  }
  /* Vicky: work out where you will be, then arrive there spinning the other way, to feed on your spin */
  let tx = v.playerPos.x, tz = v.playerPos.z
  for (let i = 0; i < 3; i++) { const t = Math.hypot(tx - x, tz - z) / 45; tx = v.playerPos.x + v.playerVel.x * t; tz = v.playerPos.z + v.playerVel.z * t }
  return { angle: at(tx, tz) + (rng() - .5) * .08, power: v.mode === 'knockout' ? TUNE.vp + rng() * .14 : .8 + rng() * .05, dir: rng() < (v.mode === 'knockout' ? TUNE.vs : .2) ? v.playerDir : (-v.playerDir as 1 | -1), wrist }
}
