import type { Unlock } from './erasers'
export interface Tip {
  id: string; name: string; about: string; len: number
  /** spin lost per second */ friction: number
  /** how hard the tip walks across the wood */ run: number
  stability: number; springy?: boolean; metal?: boolean; color: string; tipColor: string
  /** lathe outline [radius, height] from the point upward */ profile: [number, number][]
  unlock: Unlock
}
export const TIPS: Tip[] = [
  { id: 'nib', name: 'Ball pen nib', about: 'Blue-cap ball pen, cone end. An all-rounder.', len: 1.25, friction: 4.2, run: 7, stability: 1, color: '#2456b8', tipColor: '#d8b45a', profile: [[.05, 0], [.1, .22], [.13, .3], [.38, .95], [.42, 1.25]], unlock: { kind: 'start' } },
  { id: 'graphite', name: 'HB pencil tip', about: 'Sharpened graphite. Grips the wood and wanders.', len: 1.2, friction: 5.6, run: 14, stability: 1.08, color: '#e9c48c', tipColor: '#3a3a3d', profile: [[.05, 0], [.14, .3], [.4, 1], [.42, 1.2]], unlock: { kind: 'start' } },
  { id: 'refill', name: 'Gel refill end', about: 'Thin metal point. Spins longest, but stands tall.', len: 1.5, friction: 2.2, run: 3, stability: .88, metal: true, color: '#c9ced6', tipColor: '#e8ebef', profile: [[.05, 0], [.07, .6], [.2, .85], [.24, 1.5]], unlock: { kind: 'coins', n: 80 } },
  { id: 'cap', name: 'Pen cap top', about: 'Low and rounded. Very hard to topple.', len: .95, friction: 6.9, run: 10, stability: 1.25, color: '#cf2e38', tipColor: '#cf2e38', profile: [[.02, 0], [.3, .06], [.48, .25], [.52, .95]], unlock: { kind: 'wins', n: 2 } },
  { id: 'sketch', name: 'Sketch pen cap', about: 'Flat bottom. Charges all over the desk.', len: .95, friction: 5.4, run: 20, stability: 1.22, color: '#1f9d57', tipColor: '#1f9d57', profile: [[.02, 0], [.55, 0], [.62, .1], [.62, .95]], unlock: { kind: 'coins', n: 150 } },
]
export const tip = (id: string) => TIPS.find(t => t.id === id) ?? TIPS[0]
