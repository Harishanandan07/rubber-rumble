import { ERASERS, type Unlock } from './erasers.ts'
import { TIPS } from './tips.ts'
import { DESKS, EFFECTS, LIGHTS, STICKERS } from './cosmetics.ts'
import { opponent } from './opponents.ts'
export type Kind = 'body' | 'tip' | 'sticker' | 'desk' | 'effect' | 'light'
export const CATALOGUE: Record<Kind, { id: string; name: string; unlock: Unlock }[]> = { body: ERASERS, tip: TIPS, sticker: STICKERS, desk: DESKS, effect: EFFECTS, light: LIGHTS }
export interface Stats { wins: number; losses: number; knockouts: number; spinWins: number; hits: number; stolen: number; longestSpin: number; streak: number; bestStreak: number; beaten: Record<string, number> }
export const NEW_STATS: Stats = { wins: 0, losses: 0, knockouts: 0, spinWins: 0, hits: 0, stolen: 0, longestSpin: 0, streak: 0, bestStreak: 0, beaten: {} }
export interface Challenge { id: string; name: string; about: string; coins: number; goal: number; value: (s: Stats) => number }
export const CHALLENGES: Challenge[] = [
  { id: 'first', name: 'First blood, no blood', about: 'Win a battle', coins: 20, goal: 1, value: s => s.wins },
  { id: 'edge', name: 'Off the desk!', about: 'Knock 3 rubbers off the edge', coins: 40, goal: 3, value: s => s.knockouts },
  { id: 'spin', name: 'Still going', about: 'Outspin someone in 4 Last Spin rounds', coins: 40, goal: 4, value: s => s.spinWins },
  { id: 'thief', name: 'Spin thief', about: 'Steal 500 rpm in total', coins: 50, goal: 500, value: s => Math.round(s.stolen) },
  { id: 'streak', name: 'Whole bench watching', about: 'Win 3 battles in a row', coins: 60, goal: 3, value: s => s.bestStreak },
  { id: 'class', name: 'Classroom champion', about: 'Beat Arjun, Karthik and Vicky', coins: 100, goal: 3, value: s => Object.values(s.beaten).filter(Boolean).length }]
export const challengesDone = (s: Stats) => CHALLENGES.filter(c => c.value(s) >= c.goal)
/** coin items are never met here: they have to be bought */
export const isEarned = (u: Unlock, s: Stats) => u.kind === 'start' || (u.kind === 'wins' && s.wins >= u.n) || (u.kind === 'beat' && !!s.beaten[u.id]) || (u.kind === 'challenges' && challengesDone(s).length >= u.n)
export const unlockText = (u: Unlock, s?: Stats) => u.kind === 'start' ? 'Yours from the start' : u.kind === 'coins' ? `${u.n} coins` : u.kind === 'beat' ? `Beat ${opponent(u.id).name}` : u.kind === 'wins' ? `Win ${u.n} battles${s ? ` (${Math.min(s.wins, u.n)}/${u.n})` : ''}` : `Finish ${u.n} challenges${s ? ` (${Math.min(challengesDone(s).length, u.n)}/${u.n})` : ''}`
