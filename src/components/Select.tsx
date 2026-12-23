import { buildFor, opponent, OPPONENTS, type Mode } from '../data/opponents'
import { eraser } from '../data/erasers'
import { tip } from '../data/tips'
import { sfx } from '../game/sfx'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { goTo, Panel, Thumb } from './bits'
import { Lock } from './icons'
export const MODES: { id: Mode; name: string; about: string }[] = [
  { id: 'knockout', name: 'Knockout', about: 'Push the rival off the desk.' },
  { id: 'lastspin', name: 'Last Spin', about: 'Rulers fence the desk. Last one spinning wins.' }]
export function Select() {
  const mode = useGame(s => s.mode), foe = useGame(s => s.foe), set = useGame(s => s.set)
  const beaten = usePlayer(s => s.stats.beaten), build = usePlayer(s => s.build)
  return <Panel title="Choose your match" footer={<button type="button" className="btn red big" onClick={() => { sfx.play('tap'); set({ versus: false }); useGame.getState().go('battle') }}>Start battle</button>}>
    <p><button type="button" className="btn plain wide-btn" onClick={() => goTo('friend')}>Play a friend online</button></p>
    <fieldset><legend>Game</legend><div className="modes">
      {MODES.map(m => <label key={m.id} className="pick">
        <input type="radio" name="mode" checked={mode === m.id} onChange={() => { sfx.play('tap'); set({ mode: m.id }) }} />
        <b>{m.name}</b><span>{m.about}</span>
      </label>)}
    </div></fieldset>
    <fieldset><legend>Opponent</legend><div className="foes">
      {OPPONENTS.map(o => {
        const locked = !!o.needs && !beaten[o.needs], times = beaten[o.id] ?? 0, b = buildFor(o, mode)
        return <label key={o.id} className={locked ? 'pick foe locked' : 'pick foe'}>
          <input type="radio" name="foe" checked={foe === o.id} disabled={locked} onChange={() => { sfx.play('tap'); set({ foe: o.id }) }} />
          <span className="foe-pic"><Thumb build={{ ...b, hex: 'orange' }} size={76} /></span>
          <span className="foe-text">
            <span className="foe-name"><b>{o.name}</b><em>{o.level}</em></span>
            <span className="muted">{o.title}, {o.place}</span>
            {locked ? <span className="why"><Lock /> Beat {opponent(o.needs!).name} first</span> : <>
              <span>{o.bio}</span><span>{o.habit}</span>
              <span className="muted">Brings {eraser(b.body).name}. {times ? `Beaten ${times} ${times === 1 ? 'time' : 'times'}, and sharper for it.` : 'Not beaten yet.'}</span></>}
          </span>
        </label>
      })}
    </div></fieldset>
    <h2>Your rubber</h2>
    <div className="mine"><Thumb build={build} size={64} /><p>{eraser(build.body).name} on a {tip(build.tip).name}</p>
      <button type="button" className="btn plain" onClick={() => goTo('workshop')}>Change rubber</button></div>
  </Panel>
}
