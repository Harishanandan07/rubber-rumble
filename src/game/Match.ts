/** Runs a best-of-five battle on top of BattleSim. The scene calls update(); the UI reads useGame().hud. */
import { AIM, Aimer, RPM, WINS, type Fx } from './Aimer.ts'
import { BattleSim, STEP, type Launch } from './physics/BattleSim.ts'
import { decideLaunch, reaction } from './opponents/ai.ts'
import { buildFor, opponent } from '../data/opponents.ts'
import { NEW_HUD, useGame } from '../stores/gameStore.ts'
import { usePlayer } from '../stores/playerStore.ts'
export class Match extends Aimer {
  sim!: BattleSim
  readonly foe = opponent(useGame.getState().foe); readonly mode = useGame.getState().mode; readonly build = { ...usePlayer.getState().build }; readonly foeBuild = { ...buildFor(this.foe, this.mode), hex: 'orange' }
  private acc = 0; private aiWait = -1; private hold = 0; private hudAt = 0; private slow = 0; private over = false
  private readonly beaten = usePlayer.getState().stats.beaten[this.foe.id] ?? 0
  private tally = { knockouts: 0, spinWins: 0, hits: 0, stolenRpm: 0, longestSpin: 0 }
  constructor(readonly fx: (e: Fx) => void) { super(); this.setup() }
  get spinners() { return this.sim.spinners }
  /** call once the scene is mounted */
  begin() { useGame.getState().setHud({ ...NEW_HUD, message: `${this.foe.name}: “${this.foe.lines.start}”`, hint: AIM }) }
  private setup() { this.sim?.free(); this.sim = new BattleSim(this.mode, this.build, this.foeBuild); this.phase = 'aim'; this.aim = null; this.aiWait = -1; this.acc = 0 }
  private start() {
    this.setup()
    useGame.getState().setHud({ phase: 'aim', round: this.round, score: [...this.score], time: 0, status: ['ready', 'ready'], rpm: [0, 0], level: [0, 0], dirs: [this.dir, 1], message: `Round ${this.round}`, hint: AIM, aiming: false, power: 0 })
  }
  launch(l: Launch) {
    this.aim = null; this.sim.launch(0, l); this.phase = 'fight'; this.aiWait = reaction(this.foe, Math.random); this.fx({ type: 'flick', who: 0, power: l.power })
    useGame.getState().setHud({ phase: 'fight', aiming: false, power: 0, message: l.power > .93 ? 'Too hard, it wobbles!' : '', hint: '' })
  }
  update(dt: number) {
    this.slow = Math.max(0, this.slow - dt); this.acc += Math.min(dt, .05) * (this.slow > 0 ? .35 : 1)
    if (this.phase !== 'aim') while (this.acc >= STEP) { this.acc -= STEP; this.sim.step() } else this.acc = 0
    const [me, him] = this.sim.spinners, G = useGame.getState()
    if (this.phase === 'fight') {
      if (this.aiWait >= 0 && (this.aiWait -= dt) < 0) {
        const l = decideLaunch(this.foe, { mode: this.mode, playerDir: this.dir, playerPos: me.pos, playerVel: me.body.linvel(), rng: Math.random, beaten: this.beaten })
        this.sim.launch(1, l); this.fx({ type: 'flick', who: 1, power: l.power })
        G.setHud({ dirs: [this.dir, l.dir], message: l.fumble ? `${this.foe.name} fumbled it!` : l.dir === this.dir ? 'Same spin: big hits' : 'Opposite spin: steal it' })
      }
      for (const s of [me]) if (s.state === 'spinning') this.tally.longestSpin = Math.max(this.tally.longestSpin, this.sim.time)
    }
    for (const e of this.sim.drain()) {
      if (e.type === 'hit') { this.tally.hits++; if (e.gain[0] > .5) this.tally.stolenRpm += e.gain[0] * RPM; if (e.gain[0] > 5) G.setHud({ message: 'You stole spin!' }); if (e.gain[1] > 5) G.setHud({ message: `${this.foe.name} stole spin!` }); this.fx({ type: 'hit', power: e.power, x: e.x, z: e.z }) }
      else if (e.type === 'wall') this.fx(e)
      else this.fx({ type: e.type === 'out' ? 'fall' : 'topple', who: e.who })
    }
    if (this.phase === 'fight' && this.sim.outcome) this.endRound()
    if (this.phase === 'between' && !this.over && (this.hold -= dt) < 0) { if (Math.max(...this.score) >= WINS) this.finish(); else { this.round++; this.start() } }
    if ((this.hudAt -= dt) < 0) {
      this.hudAt = .08; this.showSpin(this.sim.spinners, this.sim.time)
    }
  }
  private endRound() {
    const o = this.sim.outcome!, w = o.winner; this.phase = 'between'; this.hold = 2.4; this.slow = .5
    if (w !== -1) this.score[w]++
    if (w === 0) { if (o.reason === 'edge') this.tally.knockouts++; if (this.mode === 'lastspin') this.tally.spinWins++ }
    const who = w === 0 ? 'You win' : `${this.foe.name} wins`
    this.fx({ type: 'round', winner: w })
    useGame.getState().setHud({ phase: 'between', score: [...this.score], hint: '', message: w < 0 ? 'Dead heat! Spin again' : o.reason === 'edge' ? `Off the desk! ${who} the round` : o.reason === 'centre' ? `Both stopped. ${w === 0 ? 'You are' : `${this.foe.name} is`} nearer the middle` : `${w === 0 ? 'You' : this.foe.name} spun longest` })
  }
  private finish() {
    this.over = true; const won = this.score[0] > this.score[1], t = this.tally
    const reward = usePlayer.getState().record({ won, foe: this.foe.id, baseCoins: this.foe.coins, roundsWon: this.score[0], ...t })
    this.fx({ type: 'match', won }); useGame.getState().set({ result: { won, score: [...this.score], foe: this.foe.id, mode: this.mode, reward, longestSpin: t.longestSpin, hits: t.hits, stolenRpm: t.stolenRpm } }); useGame.getState().go('results')
  }
  free() { this.sim.free() }
}
