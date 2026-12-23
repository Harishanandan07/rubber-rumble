import { create } from 'zustand'
import type { Aimer } from '../game/Aimer.ts'
/** bumping this remounts the battle */
export const useBattleKey = create(() => ({ n: 0 }))
export const battle: { current: Aimer | null; restart: () => void } = { current: null, restart: () => useBattleKey.setState(s => ({ n: s.n + 1 })) }
