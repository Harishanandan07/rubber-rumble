/** Headless battles for balance: npm run sim -- bodies|tips|foes */
import { KO, BattleSim, initPhysics, START, STEP, type Build } from '../src/game/physics/BattleSim.ts'
import { TUNE, decideLaunch, reaction } from '../src/game/opponents/ai.ts'
import { ERASERS } from '../src/data/erasers.ts'
import { TIPS } from '../src/data/tips.ts'
import { OPPONENTS, buildFor, type Mode, type Opponent } from '../src/data/opponents.ts'
await initPhysics()
if (process.env.TUNE) Object.assign(TUNE, JSON.parse(process.env.TUNE))
if (process.env.KO) Object.assign(KO, JSON.parse(process.env.KO)) // try other knockout settings without editing the game
const R = Math.random
function fight(mode: Mode, a: Build, b: Build, o?: Opponent, aim = .25) {
  const s = new BattleSim(mode, a, b), [x, z] = START[0], tx = START[1][0], tz = START[1][1], dir = (R() < .5 ? 1 : -1) as 1 | -1
  let hits = 0, wait = o ? reaction(o, R) : 0, gone = false
  s.launch(0, { angle: Math.atan2(tz - z, tx - x) + (R() - .5) * aim * 2, power: .35 + R() * .6, dir })
  if (!o) { s.launch(1, { angle: Math.atan2(z - tz, x - tx) + (R() - .5) * aim * 2, power: .35 + R() * .6, dir: R() < .5 ? 1 : -1 }); gone = true }
  while (!s.outcome && s.time < 60) {
    s.step(); for (const e of s.drain()) if (e.type === 'hit') hits++
    if (!gone && s.time > wait) { gone = true; s.launch(1, decideLaunch(o!, { mode, playerDir: dir, playerPos: s.spinners[0].pos, playerVel: s.spinners[0].body.linvel(), rng: R })) }
  }
  const r = { w: s.outcome?.winner ?? -1, why: s.outcome?.reason ?? 'timeout', t: s.time, hits }; s.free(); return r
}
function many(n: number, f: () => ReturnType<typeof fight>) {
  let w = 0, t = 0, h = 0; const why: Record<string, number> = {}
  for (let i = 0; i < n; i++) { const r = f(); w += r.w === 0 ? 1 : r.w < 0 ? .5 : 0; t += r.t; h += r.hits; why[r.why] = (why[r.why] ?? 0) + 1 }
  return `win ${(w / n * 100).toFixed(0).padStart(3)}%  ${(t / n).toFixed(1)}s  ${(h / n).toFixed(1)} hits  ${JSON.stringify(why)}`
}
const [, , what = 'foes', only = 'knockout', N = '60'] = process.argv, n = +N, mode = only as Mode, base = { body: 'classic', tip: 'nib' }
if (what === 'bodies') for (const e of ERASERS) console.log(mode, e.id.padEnd(9), many(n, () => fight(mode, { body: e.id, tip: 'nib' }, base)))
if (what === 'tips') for (const t of TIPS) console.log(mode, t.id.padEnd(9), many(n, () => fight(mode, { body: 'classic', tip: t.id }, base)))
if (what === 'foes') for (const o of OPPONENTS) console.log(mode, o.id.padEnd(9), many(n, () => fight(mode, base, buildFor(o, mode), o)))

/* foes against someone who can actually play: aims straight at a sensible power */
function pro(mode: Mode, o: Opponent, beaten: number, power: number, body: string) {
  const s = new BattleSim(mode, { body, tip: 'nib' }, buildFor(o, mode)), [x, z] = START[0], [tx, tz] = START[1], dir = (R() < .5 ? 1 : -1) as 1 | -1
  const far = (p: { x: number; z: number }) => Math.max(Math.abs(p.x) / 26, Math.abs(p.z) / 17), [me, him] = s.spinners
  let hits = 0, wait = reaction(o, R), gone = false
  s.launch(0, { angle: Math.atan2(tz - z, tx - x) + (R() - .5) * .14, power: power + (R() - .5) * .1, dir })
  while (!s.outcome && s.time < 60) {
    s.step(); for (const e of s.drain()) if (e.type === 'hit') hits++
    if (!gone && s.time > wait) { gone = true; s.launch(1, decideLaunch(o, { mode, playerDir: dir, playerPos: me.pos, playerVel: me.body.linvel(), rng: R, beaten })) }
  }
  const r = { w: s.outcome?.winner ?? -1, why: s.outcome?.reason ?? 'timeout', t: s.time, hits }; s.free(); if (r.t < 8) short++; return r
}
let short = 0
if (what === 'pro') for (const o of OPPONENTS.filter(o => !process.env.FOE || o.id === process.env.FOE)) for (const b of (process.argv[5] ?? '0').split(',')) for (const p of [.5, .8]) console.log(mode, o.id.padEnd(8), 'beaten', b, 'power', p, many(n, () => pro(mode, o, +b, p, process.argv[6] ?? 'hex')))
if (what === 'pro') console.log('rounds under 8 s:', short)
