import type { ComponentType, CSSProperties } from 'react'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useGame, type Screen } from '../stores/gameStore'
import { useWide } from './bits'
import { PANEL } from './panel'
import { TopBar } from './TopBar'
import { Select } from './Select'
import { Workshop } from './Workshop'
import { Collection } from './Collection'
import { Stats } from './Stats'
import { Battle } from './Battle'
import { Results } from './Results'
import { Friend } from './Friend'
import '../ui.css'
const PAGES: Partial<Record<Screen, ComponentType>> = { select: Select, workshop: Workshop, collection: Collection, stats: Stats, battle: Battle, results: Results, friend: Friend }
export function UI() {
  const screen = useGame(s => s.screen), wide = useWide(), Page = PAGES[screen]
  return <MotionConfig reducedMotion="user"><div className={wide ? 'ui wide' : 'ui narrow'} style={{ '--side': `${PANEL.side}px`, '--bottom': `${PANEL.bottom * 100}%` } as CSSProperties}>
    <TopBar />
    <AnimatePresence mode="wait" initial={false}>{Page && <Page key={screen} />}</AnimatePresence>
  </div></MotionConfig>
}
