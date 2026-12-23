/**
 * A battle against a person in another browser. The one who made the room runs the only BattleSim and streams it;
 * the other draws what arrives, a moment late so it stays smooth. Each sees the desk from their own side, so
 * everything crossing the wire is turned half a circle.
 */
import { AIM, Aimer, WINS, type Fx, type Seen } from './Aimer.ts'
import { BattleSim, START, STEP, type Launch, type Outcome } from './physics/BattleSim.ts'
import { listen, num, send, useRoom } from '../net/room.ts'
import { NEW_HUD, useGame } from '../stores/gameStore.ts'
import { usePlayer } from '../stores/playerStore.ts'

const RATE = 1 / 30, LATE = 90, STATES = ['held', 'spinning', 'stopped', 'out'] as const
type Who = 0 | 1; type Dir = 1 | -1; type Pair = [number, number]
/** what happened, told from the room maker's side */
type Ev =
  | { k: 'aim'; round: number; score: Pair } | { k: 'launch'; power: Pair; dirs: Pair }
  | { k: 'hit'; p: number; x: number; z: number; gain: Pair } | { k: 'wall'; p: number } | { k: 'down'; who: Who; out: boolean }
  | { k: 'end'; w: Who | -1; why: Outcome['reason']; score: Pair } | { k: 'over'; score: Pair }
/** x y z, qx qy qz qw, spin, state */
type Row = number[]
interface Shot { at: number; time: number; rows: [Row, Row] }

const pair = (v: unknown, lo: number, hi: number): Pair => { const a = Array.isArray(v) ? v : []; return [num(a[1], lo, hi), num(a[0], lo, hi)] }
const other = (w: number): Who | -1 => w === 0 ? 1 : w === 1 ? 0 : -1
/** checks an event from the wire and turns it round to my side */
function turnEvent(v: unknown): Ev | null {
  const e = (v ?? {}) as Record<string, unknown>, x = -num(e.x, -60, 60), z = -num(e.z, -60, 60), p = num(e.p, 0, 200)
  switch (e.k) {
    case 'aim': return { k: 'aim', round: num(e.round, 1, 99, 1), score: pair(e.score, 0, 9) }
    case 'launch': return { k: 'launch', power: pair(e.power, 0, 1), dirs: pair(e.dirs, -1, 1) }
    case 'hit': return { k: 'hit', p, x, z, gain: pair(e.gain, -200, 200) }
    case 'wall': return { k: 'wall', p }
    case 'down': return { k: 'down', who: e.who === 0 ? 1 : 0, out: !!e.out }
    case 'end': return { k: 'end', w: other(num(e.w, -1, 1)), why: (['edge', 'spin', 'centre', 'tie'] as const).find(r => r === e.why) ?? 'tie', score: pair(e.score, 0, 9) }
    case 'over': return { k: 'over', score: pair(e.score, 0, 9) }
  }
  return null
}
function turnRow(v: unknown): Row {
  const r = Array.isArray(v) ? v : [], n = (i: number, m: number, or = 0) => num(r[i], -m, m, or)
  return [-n(0, 300), n(1, 300), -n(2, 300), n(5, 1), n(6, 1, 1), -n(3, 1), -n(4, 1), n(7, 400), Math.round(num(r[8], 0, 3))]
}
/** a rubber drawn from the stream */
class Puppet implements Seen {
  pos = { x: 0, y: 0, z: 0 }; q = { x: 0, y: 0, z: 0, w: 1 }; spin = 0; state: Seen['state'] = 'held'; private yaw = 0
  readonly body = { rotation: () => this.q }
  constructor(readonly id: Who) { this.reset() }
  reset() { this.pos = { x: START[this.id][0], y: 0, z: START[this.id][1] }; this.q = { x: 0, y: 0, z: 0, w: 1 }; this.spin = 0; this.state = 'held' }
  show(a: Row, b: Row, k: number, dt: number) {
    const m = (i: number) => a[i] + (b[i] - a[i]) * k
    this.pos = { x: m(0), y: m(1), z: m(2) }; this.spin = m(7); this.state = STATES[b[8]]
    const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1
    if (this.state === 'spinning' && Math.abs(this.spin) > 45) {
      /* it turns too far between two pictures to blend: blend only the lean, and turn it here */
      const up = (r: Row) => [2 * (r[3] * r[4] - r[6] * r[5]), 1 - 2 * (r[3] * r[3] + r[5] * r[5]), 2 * (r[4] * r[5] + r[6] * r[3])], u = up(a), v = up(b), x = u[0] + (v[0] - u[0]) * k, y = u[1] + (v[1] - u[1]) * k, z = u[2] + (v[2] - u[2]) * k
      this.yaw += this.spin * dt; const w = 1 + y, n = Math.hypot(z, w, x) || 1, lx = z / n, lz = -x / n, lw = w / n, c = Math.cos(this.yaw / 2), d = Math.sin(this.yaw / 2)
      this.q = { x: lx * c - lz * d, y: lw * d, z: lz * c + lx * d, w: lw * c }
    } else {
      const q = [3, 4, 5, 6].map(i => a[i] + (b[i] * s - a[i]) * k), n = Math.hypot(...q) || 1
      this.q = { x: q[0] / n, y: q[1] / n, z: q[2] / n, w: q[3] / n }
    }
  }
}

export class FriendMatch extends Aimer {
  private readonly host = useRoom.getState().host; private readonly friend = useRoom.getState().friend ?? { name: 'Friend', build: usePlayer.getState().build }
  readonly mode = useRoom.getState().mode; readonly build = { ...usePlayer.getState().build }; readonly foeBuild = this.friend.build; readonly foe = { skin: '#8f5932' }
  /** room maker only */ private sim: BattleSim | null = null; private mine: Launch | null = null; private theirs: Launch | null = null; private acc = 0; private hold = 0; private slow = 0; private sendAt = 0
  /** the other side only */ private puppets: [Puppet, Puppet] = [new Puppet(0), new Puppet(1)]; private shots: Shot[] = []; private queue: { at: number; e: Ev }[] = []; private skew = Infinity; private lastAt = 0
  private time = 0; private hudAt = 0; private over = false; private quiet = 0
  private tally = { knockouts: 0, spinWins: 0, hits: 0, stolenRpm: 0, longestSpin: 0 }
  constructor(readonly fx: (e: Fx) => void) { super(); if (this.host) this.fresh() }
  get spinners(): readonly Seen[] { return this.sim ? this.sim.spinners : this.puppets }
  private fresh() { this.sim?.free(); this.sim = new BattleSim(this.mode, this.build, this.foeBuild); this.mine = this.theirs = null; this.acc = 0 }
  begin() {
    useGame.getState().setHud({ ...NEW_HUD, message: `You against ${this.friend.name}`, hint: AIM })
    listen(m => {
      if (m.t === 'ready') {
        if (this.host) {
          if (this.theirs || m.round !== this.round || (this.phase !== 'aim' && this.phase !== 'wait')) return
          this.theirs = { angle: num(m.angle, -7, 7) + Math.PI, power: num(m.power, .1, 1, .1), dir: m.dir === -1 ? -1 : 1 }; this.fire()
        }
        if (this.phase === 'aim') useGame.getState().setHud({ message: `${this.friend.name} is ready` })
      }
      else if (m.t === 'ev' && !this.host) { const e = turnEvent(m.e); if (e) { this.quiet = 0; this.queue.push({ at: this.clock(m.at), e }) } }
      else if (m.t === 's' && !this.host && Array.isArray(m.r)) { this.quiet = 0; this.shots.push({ at: this.clock(m.at), time: num(m.time, 0, 999), rows: [turnRow(m.r[1]), turnRow(m.r[0])] }) }
    })
  }
  /** the sender's clock in my time: the quickest message so far tells how far apart the two clocks are */
  private clock(v: unknown) { const at = num(v, 0, 1e13), now = performance.now(); this.skew = Math.min(this.skew + .05, now - at); return this.lastAt = Math.max(this.lastAt, at + this.skew) }

  launch(l: Launch) {
    this.aim = null; this.phase = 'wait'
    useGame.getState().setHud({ phase: 'between', aiming: false, power: 0, message: '', hint: `Ready. Waiting for ${this.friend.name} to let go.` })
    send({ t: 'ready', round: this.round, ...(this.host ? {} : l) })
    if (this.host) { this.mine = l; this.fire() }
  }
  private fire() {
    if (!this.sim || !this.mine || !this.theirs) return
    this.sim.launch(0, this.mine); this.sim.launch(1, this.theirs)
    this.tell({ k: 'launch', power: [this.mine.power, this.theirs.power], dirs: [this.mine.dir, this.theirs.dir] })
  }
  /** room maker: show it here and send it across */
  private tell(e: Ev) { send({ t: 'ev', at: performance.now(), e }); this.happen(e) }
  /** the same on both sides, always from my point of view */
  private happen(e: Ev) {
    const hud = useGame.getState().setHud, { name } = this.friend, t = this.tally
    if (e.k === 'aim') {
      this.round = e.round; this.score = e.score; this.phase = 'aim'; this.aim = null; this.time = 0
      if (this.sim) this.fresh(); else { this.shots = []; this.puppets.forEach(p => p.reset()) }
      hud({ phase: 'aim', round: e.round, score: e.score, time: 0, status: ['ready', 'ready'], rpm: [0, 0], level: [0, 0], dirs: [this.dir, 1], message: `Round ${e.round}`, hint: AIM, aiming: false, power: 0 })
    } else if (e.k === 'launch') {
      const d = (n: number): Dir => n < 0 ? -1 : 1, dirs: [Dir, Dir] = [d(e.dirs[0]), d(e.dirs[1])]
      this.phase = 'fight'; this.fx({ type: 'flick', who: 0, power: e.power[0] }); this.fx({ type: 'flick', who: 1, power: e.power[1] })
      hud({ phase: 'fight', dirs, message: e.power[0] > .93 ? 'Too hard, it wobbles!' : dirs[0] === dirs[1] ? 'Same spin: big hits' : 'Opposite spin: steal it', hint: '' })
    } else if (e.k === 'hit') {
      t.hits++; if (e.gain[0] > .5) t.stolenRpm += e.gain[0] * 9.55
      if (e.gain[0] > 5) hud({ message: 'You stole spin!' }); else if (e.gain[1] > 5) hud({ message: `${name} stole spin!` })
      this.fx({ type: 'hit', power: e.p, x: e.x, z: e.z })
    } else if (e.k === 'wall') this.fx({ type: 'wall', power: e.p })
    else if (e.k === 'down') this.fx({ type: e.out ? 'fall' : 'topple', who: e.who })
    else if (e.k === 'end') {
      this.phase = 'between'; this.score = e.score; const won = e.w === 0
      if (won) { if (e.why === 'edge') t.knockouts++; if (this.mode === 'lastspin') t.spinWins++ }
      this.fx({ type: 'round', winner: e.w })
      hud({ phase: 'between', score: e.score, hint: '', message: e.w < 0 ? 'Dead heat! Spin again' : e.why === 'edge' ? `Off the desk! ${won ? 'You win' : `${name} wins`} the round` : e.why === 'centre' ? `Both stopped. ${won ? 'You are' : `${name} is`} nearer the middle` : `${won ? 'You' : name} spun longest` })
    } else {
      if (this.over) return
      this.over = true; const won = e.score[0] > e.score[1]
      const reward = usePlayer.getState().record({ won, foe: 'friend', baseCoins: 40, roundsWon: e.score[0], ...t })
      this.fx({ type: 'match', won }); useGame.getState().set({ result: { won, score: e.score, foe: useGame.getState().foe, friend: name, mode: this.mode, reward, longestSpin: t.longestSpin, hits: t.hits, stolenRpm: t.stolenRpm } }); useGame.getState().go('results')
    }
  }
  update(dt: number) {
    if (this.sim) this.play(this.sim, dt); else this.follow(dt)
    if (this.phase === 'fight' && this.spinners[0].state === 'spinning') this.tally.longestSpin = Math.max(this.tally.longestSpin, this.time)
    if (!this.over && this.phase !== 'aim' && this.phase !== 'wait' && (this.hudAt -= dt) < 0) { this.hudAt = .08; this.showSpin(this.spinners, this.time) }
  }
  private play(sim: BattleSim, dt: number) {
    if (this.phase === 'aim' || this.phase === 'wait') return
    this.slow = Math.max(0, this.slow - dt); this.acc += Math.min(dt, .05) * (this.slow > 0 ? .35 : 1)
    while (this.acc >= STEP) { this.acc -= STEP; sim.step() }
    this.time = sim.time
    for (const e of sim.drain()) {
      if (e.type === 'hit') this.tell({ k: 'hit', p: e.power, x: e.x, z: e.z, gain: e.gain })
      else if (e.type === 'wall') this.tell({ k: 'wall', p: e.power })
      else this.tell({ k: 'down', who: e.who, out: e.type === 'out' })
    }
    if (!this.over && (this.sendAt -= dt) < 0) {
      this.sendAt = RATE; const r = (n: number) => Math.round(n * 1000) / 1000
      send({ t: 's', at: performance.now(), time: r(sim.time), r: sim.spinners.map(s => { const p = s.pos, q = s.body.rotation(); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.spin, STATES.indexOf(s.state)].map(r) }) })
    }
    if (this.phase === 'fight' && sim.outcome) {
      const { winner: w, reason: why } = sim.outcome, score: Pair = [...this.score]; if (w !== -1) score[w]++
      this.hold = 2.6; this.slow = .5; this.tell({ k: 'end', w, why, score })
    } else if (this.phase === 'between' && !this.over && (this.hold -= dt) < 0) {
      if (Math.max(...this.score) >= WINS) this.tell({ k: 'over', score: this.score }); else this.tell({ k: 'aim', round: this.round + 1, score: this.score })
    }
  }
  private follow(dt: number) {
    const now = performance.now() - LATE
    while (this.queue.length && this.queue[0].at <= now) this.happen(this.queue.shift()!.e)
    if (this.phase === 'aim' || this.phase === 'wait') return
    while (this.shots.length > 2 && this.shots[1].at <= now) this.shots.shift()
    const [a, b = a] = this.shots
    if (a) { const k = b.at > a.at ? Math.min(1, Math.max(0, (now - a.at) / (b.at - a.at))) : 1; this.time = a.time + (b.time - a.time) * k; this.puppets.forEach((p, i) => p.show(a.rows[i], b.rows[i], k, dt)) }
    if (!this.over && (this.quiet += dt) > 2) { this.quiet = -3; useGame.getState().setHud({ message: `Waiting for ${this.friend.name}…` }) }
  }
  free() { listen(null); this.sim?.free(); this.sim = null }
}
