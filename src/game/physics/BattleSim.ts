/**
 * Two eraser spinners on a desk. No React, no rendering: the same class runs in the game and in scripts/sim.ts.
 *
 * Rapier owns rigid-body motion, gravity, falling, walls and every contact impulse, including the rim friction that
 * lets one rubber drag spin out of another. A block on a pin point is not naturally stable, so while a rubber has
 * spin we steer its axis toward a chosen lean (the stand-in for gyroscopic stiffness). When spin runs out the help
 * stops and Rapier simply lets it fall over.
 */
import RAPIER from '@dimforge/rapier3d-compat'
import { eraser, spinInertia, sweepRadius, type EraserBody } from '../../data/erasers.ts'
import { tip as tipOf, type Tip } from '../../data/tips.ts'
import type { Mode } from '../../data/opponents.ts'

export const HX = 26, HZ = 17, STEP = 1 / 240
export const START: [number, number][] = [[-9, 9], [9, -9]]
/** knockout feel: pull toward the middle, fastest a hit may send a rubber, corner kick strength, and how much the last two loosen per second after the calm start */
export const KO = { pull: 3.2, cap: 32, kick: 1, grow: 2, /** how fast spin is lost, 1 = the first version */ wear: .55, /** seconds before the desk starts to loosen */ calm: 7, /** share of spin kept when two rubbers turning the same way grind together; otherwise those rounds are over in seconds */ keep: .9 }
export interface Build { body: string; tip: string }
export interface Launch { /** heading on the desk, radians, 0 = +x, toward +z */ angle: number; power: number; dir: 1 | -1; /** a practised wrist puts on more spin; 1 = yours */ wrist?: number }
export type SimEvent =
  | { type: 'hit'; power: number; x: number; z: number; gain: [number, number] }
  | { type: 'wall'; power: number } | { type: 'stopped' | 'out'; who: 0 | 1 }
export interface Outcome { winner: 0 | 1 | -1; reason: 'edge' | 'spin' | 'centre' | 'tie' }
type V = { x: number; y: number; z: number }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const initPhysics = () => RAPIER.init()

export class Spinner {
  readonly e: EraserBody; readonly t: Tip; readonly R: number; readonly I: number
  body: RAPIER.RigidBody; sweep: RAPIER.Collider; slab: RAPIER.Collider; tipCol: RAPIER.Collider
  state: 'held' | 'spinning' | 'stopped' | 'out' = 'held'
  spin = 0; lean = 0; phase = 0; kick = 0; cool = 0; grind = 0; pre: V = { x: 0, y: 0, z: 0 }; preSpin = 0
  constructor(readonly sim: BattleSim, readonly id: 0 | 1, b: Build) {
    this.e = eraser(b.body); this.t = tipOf(b.tip); this.R = sweepRadius(this.e); this.I = spinInertia(this.e)
    const w = sim.world, { e, t, R, I } = this, mid = t.len + e.h / 2, [x, z] = START[id]
    this.phase = sim.rng() * 6.28
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, 0, z).setCanSleep(false)
      .setAdditionalMassProperties(e.mass, { x: 0, y: mid, z: 0 }, { x: I * .6, y: I, z: I * .6 }, { x: 0, y: 0, z: 0, w: 1 }))
    const Min = RAPIER.CoefficientCombineRule.Min
    this.tipCol = w.createCollider(RAPIER.ColliderDesc.ball(.14).setTranslation(0, .14, 0).setDensity(0).setFriction(0).setFrictionCombineRule(Min).setRestitution(0).setRestitutionCombineRule(Min), this.body)
    this.sweep = w.createCollider(RAPIER.ColliderDesc.cylinder(e.h / 2, R).setTranslation(0, mid, 0).setDensity(0).setFriction(e.grip).setRestitution(.55), this.body)
    this.slab = w.createCollider((e.shape === 'block' ? RAPIER.ColliderDesc.cuboid(e.l / 2, e.h / 2, e.w / 2) : RAPIER.ColliderDesc.cylinder(e.h / 2, R)).setTranslation(0, mid, 0).setDensity(0).setFriction(.8).setRestitution(.1), this.body)
    this.slab.setEnabled(false)
  }
  get pos() { return this.body.translation() }
  up(): V { const q = this.body.rotation(); return { x: 2 * (q.x * q.y - q.w * q.z), y: 1 - 2 * (q.x * q.x + q.z * q.z), z: 2 * (q.y * q.z + q.w * q.x) } }
  launch(l: Launch) {
    const { rng } = this.sim, p = clamp(l.power, .05, 1), heft = Math.pow(13 / this.e.mass, .35)
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    const a = l.angle + (rng() - .5) * .07, v = (12 + 50 * p) * heft
    this.spin = l.dir * (86 + 34 * p) * (l.wrist ?? 1) * heft * (.97 + rng() * .06)
    this.body.setLinvel({ x: Math.cos(a) * v, y: 0, z: Math.sin(a) * v }, true)
    this.body.setAngvel({ x: 0, y: this.spin, z: 0 }, true)
    this.kick = .05 + Math.max(0, p - .85) * 1.1; this.state = 'spinning'
  }
  /** spin below which this build can no longer stand */
  get need() { return 17 / this.t.stability }
  before() { this.pre = { ...this.body.linvel() }; this.preSpin = this.spin }
  after(dt: number) {
    if (this.state === 'held' || this.state === 'out') return
    const b = this.body, p = b.translation(); this.cool -= dt
    if (Math.abs(p.x) > HX + .1 || Math.abs(p.z) > HZ + .1 || p.y < -1) {
      this.state = 'out'; this.slab.setEnabled(true); this.sweep.setEnabled(false); this.sim.emit({ type: 'out', who: this.id }); return
    }
    const w = b.angvel(), u = this.up(), v = b.linvel()
    this.spin = w.x * u.x + w.y * u.y + w.z * u.z
    if (this.grind > 0 && Math.abs(this.spin) < Math.abs(this.preSpin)) this.spin += (this.preSpin - this.spin) * this.grind
    if (this.state === 'stopped') { return }
    const s = Math.sign(this.spin) || 1, a = Math.abs(this.spin), ground = p.y < .12
    const loss = ((ground ? Math.max(.8, this.t.friction + this.e.drag) : 0) + .026 * a) * KO.wear
    this.spin = s * Math.max(0, a - loss * dt)
    if (ground) {
      const ko = this.sim.mode === 'knockout', late = ko ? 1 + KO.grow * Math.max(0, this.sim.time - KO.calm) : 1, pull = ko ? KO.pull / late : 5.6, cap = (ko ? KO.cap : 36) * Math.min(1.5, Math.sqrt(late)), run = this.t.run * Math.min(1, a / 70), fast = this.cool > 0 ? Math.min(1, cap * Math.pow(13 / this.e.mass, .25) / (Math.hypot(v.x, v.z) || 1)) : 1 /* no single hit should clear the desk from the middle */, k = Math.exp(-(.3 + this.t.friction * .05) * dt) * fast
      /* the desk is worn slightly hollow, so rubbers drift back to the middle */
      b.setLinvel({ x: (v.x + (Math.cos(this.phase * .6) * run - pull * p.x) * dt) * k, y: Math.min(v.y, 40), z: (v.z + (Math.sin(this.phase * .6) * run - pull * 1.2 * p.z) * dt) * k }, true)
    }
    const weak = clamp((this.need * 2.6 - a) / (this.need * 1.6), 0, 1)
    this.kick *= Math.exp(-2.2 * dt)
    this.lean += (.025 + weak * weak * .26 + this.kick - this.lean) * Math.min(1, 6 * dt)
    this.phase -= s * (2.2 + 260 / (a + 25)) * dt
    /* steer the axis toward (lean, phase) */
    const d = { x: Math.sin(this.lean) * Math.cos(this.phase), y: Math.cos(this.lean), z: Math.sin(this.lean) * Math.sin(this.phase) }, g = 22
    b.setAngvel({ x: u.x * this.spin + (u.y * d.z - u.z * d.y) * g, y: u.y * this.spin + (u.z * d.x - u.x * d.z) * g, z: u.z * this.spin + (u.x * d.y - u.y * d.x) * g }, true)
    if (a < this.need) {
      this.state = 'stopped'; this.sweep.setEnabled(false); this.slab.setEnabled(true); this.tipCol.setFriction(.5)
      b.setAngularDamping(1.6); b.setLinearDamping(1.5); this.sim.emit({ type: 'stopped', who: this.id })
    }
  }
}

export class BattleSim {
  world: RAPIER.World; spinners: [Spinner, Spinner]; events: SimEvent[] = []; time = 0; outcome: Outcome | null = null
  private walls: RAPIER.Collider[] = []; private wallCool = 0
  constructor(readonly mode: Mode, a: Build, b: Build, readonly rng: () => number = Math.random) {
    this.world = new RAPIER.World({ x: 0, y: -300, z: 0 }); this.world.timestep = STEP
    const fixed = (hx: number, hy: number, hz: number, x: number, y: number, z: number, f = .6, r = 0) =>
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(f).setRestitution(r))
    fixed(HX, 1, HZ, 0, -1, 0); fixed(200, 1, 200, 0, -45, 0)
    if (mode === 'lastspin') this.walls = [fixed(HX, 6, .6, 0, 6, -HZ + .6, .25, .75), fixed(HX, 6, .6, 0, 6, HZ - .6, .25, .75), fixed(.6, 6, HZ, -HX + .6, 6, 0, .25, .75), fixed(.6, 6, HZ, HX - .6, 6, 0, .25, .75)]
    this.spinners = [new Spinner(this, 0, a), new Spinner(this, 1, b)]
  }
  emit(e: SimEvent) { this.events.push(e) }
  drain() { const e = this.events; this.events = []; return e }
  launch(who: 0 | 1, l: Launch) { this.spinners[who].launch(l) }
  step() {
    const [A, B] = this.spinners; A.before(); B.before()
    this.world.step(); if (A.state !== 'held' || B.state !== 'held') this.time += STEP
    let hit: { n: V } | null = null
    if (A.state === 'spinning' && B.state === 'spinning') this.world.contactPair(A.sweep, B.sweep, (m, flip) => { if (m.numContacts() > 0 && m.contactDist(0) < .02) { const n = m.normal(); hit = { n: flip ? { x: -n.x, y: 0, z: -n.z } : n } } })
    A.grind = B.grind = hit && A.spin * B.spin > 0 ? KO.keep : 0
    A.after(STEP); B.after(STEP)
    if (hit && A.cool <= 0) this.corners(A, B)
    this.wallCool -= STEP
    if (this.walls.length && this.wallCool <= 0) for (const s of this.spinners) for (const w of this.walls) this.world.contactPair(s.sweep, w, m => { if (m.numContacts() > 0 && m.contactDist(0) < .02 && this.wallCool <= 0) { this.wallCool = .12; this.emit({ type: 'wall', power: Math.hypot(s.pre.x, s.pre.z) }) } })
    this.judge()
  }
  /** Rapier sees a smooth disc; this adds the extra kick real corners give when their rims are moving against each other. */
  private corners(A: Spinner, B: Spinner) {
    const p = A.pos, q = B.pos, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d
    const slip = (A.pre.x - B.pre.x) * nz - (A.pre.z - B.pre.z) * nx + A.preSpin * A.R + B.preSpin * B.R
    const close = Math.max(0, (A.pre.x - B.pre.x) * nx + (A.pre.z - B.pre.z) * nz)
    const edge = (A.e.edge + B.e.edge) / 2, im = 1 / A.e.mass + 1 / B.e.mass
    const ko = this.mode === 'knockout' ? KO.kick * (1 + KO.grow * Math.max(0, this.time - KO.calm)) : 1, extra = (3 + edge * Math.abs(slip) * .05 * (.45 + this.rng() * 1.1)) * ko, J = extra / im
    const push = (s: Spinner, k: number) => { const v = s.body.linvel(), hop = s.t.springy ? extra * .3 : 0; const x = v.x + nx * J * k / s.e.mass, z = v.z + nz * J * k / s.e.mass; s.body.setLinvel({ x, y: v.y + hop, z }, true) }
    push(A, -1); push(B, 1)
    const power = extra + close
    for (const s of [A, B]) { s.cool = .09; s.kick = Math.min(.3, s.kick + power * .0021 / s.e.durability) }
    this.emit({ type: 'hit', power, x: p.x + nx * A.R, z: p.z + nz * A.R, gain: [Math.abs(A.spin) - Math.abs(A.preSpin), Math.abs(B.spin) - Math.abs(B.preSpin)] })
  }
  private judge() {
    if (this.outcome) return
    const [a, b] = this.spinners.map(s => s.state)
    if (a === 'out' || b === 'out') { this.outcome = a === b ? { winner: -1, reason: 'tie' } : { winner: a === 'out' ? 1 : 0, reason: 'edge' }; return }
    if (this.mode === 'lastspin') { if (a === 'stopped' || b === 'stopped') this.outcome = a === b ? { winner: -1, reason: 'tie' } : { winner: a === 'stopped' ? 1 : 0, reason: 'spin' } }
    else if (a === 'stopped' && b === 'stopped') { const r = this.spinners.map(s => Math.hypot(s.pos.x / HX, s.pos.z / HZ)); this.outcome = { winner: r[0] <= r[1] ? 0 : 1, reason: 'centre' } }
  }
  free() { this.world.free() }
}
