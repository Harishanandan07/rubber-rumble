import { useState } from 'react'
import { CHALLENGES, type Stats as S } from '../data/unlocks'
import { sfx } from '../game/sfx'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { Meter, Panel } from './bits'
import { Coin, Tick } from './icons'
const rate = (s: S) => s.wins + s.losses ? s.wins / (s.wins + s.losses) : null
const grade = (r: number | null) => r === null ? '–' : r >= .8 ? 'A+' : r >= .65 ? 'A' : r >= .5 ? 'B' : r >= .35 ? 'C' : 'D'
const remark = (s: S) => {
  const r = rate(s)
  if (r === null) return 'No marks yet. Please attend at least one battle.'
  if (s.streak >= 3) return `${s.streak} wins in a row. Kindly let the others have a turn.`
  if (s.beaten.vicky) return 'Beat Vicky! The staff room is still talking about it.'
  if (r < .35) return 'Has potential. A softer flick will help more than a harder one.'
  if (s.stolen >= 500) return 'Borrows spin from classmates and never returns it.'
  if (s.knockouts >= 5 && s.knockouts >= s.spinWins) return 'Too many rubbers found on the floor. Good aim, though.'
  if (s.spinWins >= 4) return 'Very patient. If only homework got the same attention.'
  return 'Regular and sincere. Can do even better with less talking.'
}
export function Stats() {
  const s = usePlayer(p => p.stats), done = usePlayer(p => p.done), [ask, setAsk] = useState(false), r = rate(s)
  const rows: [string, string | number][] = [['Battles won', s.wins], ['Battles lost', s.losses], ['Win rate', r === null ? '–' : `${Math.round(r * 100)}%`], ['Knocked off the desk', s.knockouts], ['Longest spin', s.longestSpin ? `${s.longestSpin.toFixed(1)} s` : '–'], ['Rpm stolen', Math.round(s.stolen).toLocaleString('en-IN')], ['Best streak', s.bestStreak]]
  return <Panel title="Report card">
    <div className="report"><table><thead><tr><th scope="col">Subject</th><th scope="col">Marks</th></tr></thead>
      <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
      <p className="grade"><span>Grade</span><b>{grade(r)}</b></p></div>
    <h2>Teacher’s remark</h2><p className="redpen">{remark(s)}</p>
    <h2>Challenges</h2>
    <ul className="challenges">{CHALLENGES.map(c => {
      const v = Math.min(c.value(s), c.goal), ok = done.includes(c.id)
      return <li key={c.id}><div><b>{c.name}</b><span>{c.about}</span></div>
        <span className={ok ? 'good reward' : 'reward'}>{ok ? <><Tick />Done</> : <><Coin s={18} />{c.coins}</>}</span>
        <Meter value={v / c.goal} label={`${v} of ${c.goal}`} /><span className="muted count" aria-hidden="true">{v}/{c.goal}</span></li>
    })}</ul>
    <h2>Start over</h2>
    {ask ? <div className="confirm" role="group" aria-label="Confirm erasing"><p>This rubs out your coins, rubbers, saved builds and marks. It cannot be undone.</p>
      <button type="button" className="btn plain" autoFocus onClick={() => { sfx.play('tap'); setAsk(false) }}>Keep everything</button>
      <button type="button" className="btn red" onClick={() => { usePlayer.getState().reset(); useGame.getState().set({ foe: 'arjun', result: null }); sfx.play('tap'); setAsk(false) }}>Yes, erase it all</button></div>
      : <button type="button" className="btn plain" onClick={() => { sfx.play('tap'); setAsk(true) }}>Erase everything</button>}
  </Panel>
}
