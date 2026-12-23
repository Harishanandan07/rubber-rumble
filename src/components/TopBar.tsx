import { sfx } from '../game/sfx'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { useRoom } from '../net/room'
import { goTo } from './bits'
import { Bell, Coin, Sound } from './icons'
export function SoundToggle({ words }: { words?: boolean }) {
  const on = usePlayer(s => s.sound)
  return <button type="button" className={words ? 'btn plain' : 'btn plain icon'} aria-pressed={on} aria-label="Sound" title={on ? 'Sound is on' : 'Sound is off'}
    onClick={() => { usePlayer.getState().toggleSound(); if (!on) sfx.play('tap') }}><Sound on={on} />{words && (on ? 'Sound on' : 'Sound off')}</button>
}
export function TopBar() {
  const inRoom = useRoom(s => s.state !== 'off'), screen = useGame(s => s.screen), coins = usePlayer(s => s.coins)
  if (screen === 'battle') return null
  const docked = screen !== 'hub' && screen !== 'results'
  return <header className={docked ? 'topbar docked' : 'topbar'}>
    {screen === 'hub'
      ? <div className="title"><h1>Rubber Rumble</h1><p>Pick something off your desk</p></div>
      : <button type="button" className="btn plain" onClick={() => goTo('hub')}><Bell />{inRoom && screen === 'workshop' ? 'Back to room' : 'Back to desk'}</button>}
    <div className="purse">
      <span className="coins" role="img" aria-label={`${coins} coins`}><Coin />{coins}</span>
      <SoundToggle />
    </div>
  </header>
}
