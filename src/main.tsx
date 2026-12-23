import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initPhysics } from './game/physics/BattleSim'
import { redrawOnFonts } from './scene/textures'
import { hasInvite } from './components/Friend'
import { useGame } from './stores/gameStore'
import './ui.css'
const fonts = Promise.race([Promise.all(['800 40px "Baloo 2"', '600 20px "Baloo 2"', '400 20px Kalam', '700 40px Kalam'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {})
if (hasInvite) { useGame.getState().go('friend'); history.replaceState(null, '', location.pathname) }
Promise.all([initPhysics(), fonts]).then(() => { createRoot(document.getElementById('root')!).render(<App />); void redrawOnFonts() })
  .catch(e => { document.querySelector('#boot p')!.textContent = 'The classroom could not open: ' + (e?.message ?? e) })
