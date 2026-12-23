/** Dimensions in cm, mass in grams. Handling numbers are game balance, tuned with `npm run sim`. */
export type Unlock =
  | { kind: 'start' } | { kind: 'wins'; n: number } | { kind: 'beat'; id: string }
  | { kind: 'coins'; n: number } | { kind: 'challenges'; n: number }
export type Shape = 'block' | 'round' | 'hex'
export interface EraserBody {
  id: string; name: string
  /** original = our own design; neon = original designs in the DOMS Neon colour spirit; tribute = modelled on a real product */
  collection: 'original' | 'neon' | 'tribute'
  about: string; shape: Shape
  l: number; w: number; h: number; mass: number
  grip: number; edge: number; drag: number; durability: number
  base: string; sleeve: string; accent: string
  art: 'plain' | 'classic' | 'neon' | 'hex' | 'panther' | 'bolt' | 'brick' | 'champ' | 'round' | 'doms' | 'apsara' | 'nataraj' | 'camlin'
  unlock: Unlock
}
export const ERASERS: EraserBody[] = [
  { id: 'hex', name: 'DOMS Neon Hex', collection: 'neon', about: 'The one in the clear hexagon case. White middle, neon edges, six corners to hit with.', shape: 'hex', l: 4.9, w: 4.9, h: 1.3, mass: 13, grip: .95, edge: .5, drag: .6, durability: 1.05, base: '#fbfbfd', sleeve: '#ff2f7d', accent: '#4a9be8', art: 'hex', unlock: { kind: 'start' } },
  { id: 'classic', name: 'The Classic', collection: 'original', about: 'The two-tone rubber everyone had. The blue end never did rub out ink.', shape: 'block', l: 5.6, w: 2.4, h: 1.2, mass: 13, grip: .8, edge: .8, drag: 0, durability: 1, base: '#d9534a', sleeve: '#d9534a', accent: '#4a6fa8', art: 'classic', unlock: { kind: 'start' } },
  { id: 'doms', name: 'DOMS Dust Free', collection: 'tribute', about: 'White block in the grey doodled sleeve with the blue band.', shape: 'block', l: 5.4, w: 2.5, h: 1.3, mass: 13.5, grip: .78, edge: .75, drag: .4, durability: 1.05, base: '#fbfbf8', sleeve: '#dfe3e8', accent: '#1d5bb8', art: 'doms', unlock: { kind: 'start' } },
  { id: 'nataraj', name: 'Nataraj 621', collection: 'tribute', about: 'White block with the red band printed straight on it.', shape: 'block', l: 4.6, w: 2.7, h: 1.3, mass: 13, grip: .85, edge: .65, drag: -.2, durability: 1, base: '#f8f6ee', sleeve: '#f8f6ee', accent: '#d2232a', art: 'nataraj', unlock: { kind: 'start' } },
  { id: 'apsara', name: 'Apsara Non-Dust', collection: 'tribute', about: 'Teal and black sleeve with the lime strip. Long, with sharp corners.', shape: 'block', l: 6, w: 2.3, h: 1.2, mass: 13.2, grip: .72, edge: 1, drag: -1, durability: .95, base: '#ffffff', sleeve: '#12939a', accent: '#c6d92f', art: 'apsara', unlock: { kind: 'coins', n: 120 } },
  { id: 'camlin', name: 'Camlin Exam', collection: 'tribute', about: 'The orange sleeve you bought the night before the exam.', shape: 'block', l: 5.2, w: 2.8, h: 1.4, mass: 14, grip: .88, edge: .7, drag: .6, durability: 1.1, base: '#fdfdfb', sleeve: '#f0701c', accent: '#d3202c', art: 'camlin', unlock: { kind: 'coins', n: 150 } },
  { id: 'panther', name: 'Pink Panther', collection: 'original', about: 'Small, soft and strawberry-scented. Quick on its tip.', shape: 'block', l: 4.6, w: 2.5, h: 1.2, mass: 12.6, grip: .95, edge: .55, drag: -1, durability: .95, base: '#f58ab4', sleeve: '#f58ab4', accent: '#c23c78', art: 'panther', unlock: { kind: 'wins', n: 3 } },
  { id: 'bolt', name: 'Blue Bolt', collection: 'original', about: 'The lightest rubber here. Fast, but easily thrown.', shape: 'block', l: 5, w: 2.1, h: 1.1, mass: 11.8, grip: .7, edge: .95, drag: -1.4, durability: .85, base: '#4fa3e0', sleeve: '#4fa3e0', accent: '#ffe04a', art: 'bolt', unlock: { kind: 'wins', n: 8 } },
  { id: 'brick', name: 'The Brick', collection: 'original', about: 'Half a drawing-class slab. Nobody wants to be hit by it.', shape: 'block', l: 5.8, w: 3.1, h: 1.8, mass: 17, grip: .7, edge: .55, drag: 3, durability: 1.4, base: '#b8563c', sleeve: '#b8563c', accent: '#8b3a27', art: 'brick', unlock: { kind: 'beat', id: 'vicky' } },
  { id: 'neonrush', name: 'Neon Rush', collection: 'neon', about: 'Colour blocks beside black, after the DOMS Neon pencil box.', shape: 'block', l: 5.2, w: 2.5, h: 1.2, mass: 12.7, grip: .8, edge: .85, drag: -.9, durability: 1, base: '#e8f23c', sleeve: '#1a1a1c', accent: '#ff2f8e', art: 'neon', unlock: { kind: 'challenges', n: 3 } },
  { id: 'round', name: 'Hand-cut Round', collection: 'original', about: 'Trimmed with a blade under the desk. Its grippy rim steals spin.', shape: 'round', l: 4.9, w: 4.9, h: 1.3, mass: 13.5, grip: 1.02, edge: .12, drag: 1.8, durability: 1.1, base: '#ff5fa0', sleeve: '#ffffff', accent: '#ff5fa0', art: 'round', unlock: { kind: 'coins', n: 200 } },
  { id: 'champ', name: 'School Champ', collection: 'original', about: 'Sports Day maroon and gold. Good at everything, best at showing off.', shape: 'block', l: 5.4, w: 2.8, h: 1.4, mass: 14.5, grip: 1, edge: .8, drag: -.2, durability: 1.35, base: '#fff6dc', sleeve: '#8d1f33', accent: '#e8b53a', art: 'champ', unlock: { kind: 'coins', n: 400 } },
]
export const eraser = (id: string) => ERASERS.find(e => e.id === id) ?? ERASERS[0]
/** The five colours of the real Neon Hex. Looks only. */
export const HEX_COLOURS = [{ id: 'pink', c: '#ff2f7d' }, { id: 'green', c: '#35c94f' }, { id: 'orange', c: '#ff6a1f' }, { id: 'blue', c: '#1f9cf0' }, { id: 'purple', c: '#7a3fc4' }]
/** radius of the circle the corners sweep while spinning */
export const sweepRadius = (e: EraserBody) => e.shape === 'round' ? e.l / 2 : e.shape === 'hex' ? e.l / 2 * .97 : Math.hypot(e.l, e.w) / 2 * .94
export const spinInertia = (e: EraserBody) => e.mass * (e.shape === 'round' ? e.l * e.l / 8 : e.shape === 'hex' ? e.l * e.l * 5 / 48 : (e.l * e.l + e.w * e.w) / 12)
