import { useEffect, useState } from 'react'
import { eraser } from '../data/erasers'
import { tip } from '../data/tips'
import { sfx } from '../game/sfx'
import { cleanCode, codeReady, joinRoom, leave, makeRoom, roomLink, setMode, start, useRoom, wantAgain } from '../net/room'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { goTo, Panel, Thumb } from './bits'
import { MODES } from './Select'
/** the code in the link you were sent; used once */
const invited = cleanCode(new URLSearchParams(location.search).get('room') ?? '')
export const hasInvite = codeReady(invited)

function Name() {
  const name = usePlayer(s => s.name)
  return <label className="field"><b>Your name</b><input type="text" value={name} maxLength={14} autoComplete="nickname" placeholder="What your friend will see" onChange={e => usePlayer.getState().setName(e.target.value)} /></label>
}
function Share({ code }: { code: string }) {
  const [said, setSaid] = useState(''), link = roomLink(code)
  const copy = async () => { sfx.play('tap'); try { await navigator.clipboard.writeText(link); setSaid('Link copied. Send it to your friend.') } catch { setSaid('Could not copy. Read out the code instead.') } }
  const share = async () => { sfx.play('tap'); try { await navigator.share({ title: 'Rubber Rumble', text: `Bring your rubber. Room ${code}`, url: link }) } catch { /* they closed the share sheet */ } }
  return <>
    <p className="code" role="img" aria-label={`Room code ${[...code].join(' ')}`}>{code}</p>
    <div className="row">
      <button type="button" className="btn red" onClick={copy}>Copy link</button>
      {'share' in navigator && <button type="button" className="btn plain" onClick={share}>Share</button>}
    </div>
    <p className="muted" role="status">{said || 'Your friend opens the link, or types this code.'}</p>
  </>
}
function Modes({ locked }: { locked: boolean }) {
  const mode = useRoom(s => s.mode)
  return <fieldset><legend>Game</legend><div className="modes">{MODES.map(m => <label key={m.id} className={locked && mode !== m.id ? 'pick locked' : 'pick'}>
    <input type="radio" name="room-mode" checked={mode === m.id} disabled={locked} onChange={() => { sfx.play('tap'); setMode(m.id) }} /><b>{m.name}</b><span>{m.about}</span></label>)}</div></fieldset>
}
function Mine() {
  const build = usePlayer(s => s.build)
  return <><h2>Your rubber</h2><div className="mine"><Thumb build={build} size={64} /><p>{eraser(build.body).name} on a {tip(build.tip).name}</p>
    <button type="button" className="btn plain" onClick={() => goTo('workshop')}>Change rubber</button></div></>
}
export function Friend() {
  const { state, host, code, friend, note, again } = useRoom(), [typed, setTyped] = useState(invited), played = useGame(s => !!s.result?.friend)
  /* sitting in the room after a battle means you are up for another */
  useEffect(() => { if (state === 'linked' && !host && played) wantAgain() }, [state, host, played])
  if (state === 'linked' && friend) return <Panel title={`${friend.name} is here`} footer={host
    ? <button type="button" className="btn red big" onClick={() => { sfx.play('tap'); start() }}>Start battle</button>
    : <p role="status">Waiting for {friend.name} to start.</p>}>
    {again[1] && host && <p className="good">{friend.name} wants another battle.</p>}
    <h2>{friend.name}’s rubber</h2>
    <div className="mine"><Thumb build={friend.build} size={64} /><p>{eraser(friend.build.body).name} on a {tip(friend.build.tip).name}</p></div>
    <Modes locked={!host} />
    {!host && <p className="muted">{friend.name} picks the game.</p>}
    <Mine />
    <p className="space"><button type="button" className="btn plain" onClick={() => { sfx.play('tap'); leave() }}>Leave room</button></p>
  </Panel>
  if (state === 'opening' || state === 'waiting') return <Panel title="Your room">
    {state === 'opening' ? <p role="status">Opening a room…</p> : <><Share code={code} /><p className="space" role="status"><b>Waiting for your friend…</b><br />Keep this page open.</p><Modes locked={false} /><Mine /></>}
    <p className="space"><button type="button" className="btn plain" onClick={() => { sfx.play('tap'); leave() }}>Close room</button></p>
  </Panel>
  if (state === 'joining') return <Panel title={`Joining ${code}`}>
    <p role="status">{note || 'Looking for your friend…'}</p>
    <p className="space"><button type="button" className="btn plain" onClick={() => { sfx.play('tap'); leave() }}>Stop</button></p>
  </Panel>
  const join = () => { sfx.play('tap'); joinRoom(typed) }
  const joinForm = <form className="join" onSubmit={e => { e.preventDefault(); if (codeReady(typed)) join() }}>
    <label className="field"><b>Room code</b><input type="text" className="code-in" value={typed} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCDE" onChange={e => setTyped(cleanCode(e.target.value))} /></label>
    <button type="submit" className={hasInvite ? 'btn red' : 'btn plain'} disabled={!codeReady(typed)}>Join</button></form>
  const make = <button type="button" className={hasInvite ? 'btn plain' : 'btn red big'} onClick={() => { sfx.play('tap'); makeRoom() }}>Make a room</button>
  return <Panel title="Play a friend">
    {note && <p className="bad" role="alert">{note}</p>}
    <Name />
    {hasInvite ? <><h2>Your friend is waiting</h2>{joinForm}<h2>Or start your own</h2>{make}</>
      : <><h2>Start a room</h2><p className="space-s">You get a link to send. You each play from your own screen.</p>{make}<h2>Got a code?</h2>{joinForm}</>}
    <Mine />
    <p className="muted">The two browsers connect to each other directly, so play with people you know.</p>
  </Panel>
}
