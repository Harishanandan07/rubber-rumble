export type Mode = 'knockout' | 'lastspin'
export interface Opponent {
  id: 'arjun' | 'karthik' | 'vicky'; name: string; title: string; place: string; level: string; bio: string; habit: string
  build: { body: string; tip: string; sticker: string }; /** what they bring to Last Spin */ spinBuild?: { body: string; tip: string; sticker: string }; skin: string; hair: 'bowl' | 'side' | 'spike'
  coins: number; needs?: string; lines: { start: string; win: string; lose: string }
}
export const OPPONENTS: Opponent[] = [
  { id: 'arjun', name: 'Arjun', title: 'Beginner', place: 'Front Bench', level: 'Easy', bio: 'Forgets his homework, his tiffin and which way he was aiming.', habit: 'Wild aim, sometimes fumbles the flick.', build: { body: 'classic', tip: 'nib', sticker: 'smile' }, skin: '#a86d43', hair: 'bowl', coins: 30, lines: { start: 'Wait, which side do I hold?', win: 'I won? I actually won!', lose: 'My rubber was new, that’s why.' } },
  { id: 'karthik', name: 'Karthik', title: 'Strategist', place: 'Back Bench', level: 'Medium', bio: 'First rank in maths. Watches your fingers before he moves his.', habit: 'Holds the centre, spins opposite to you.', build: { body: 'doms', tip: 'cap', sticker: 'none' }, spinBuild: { body: 'nataraj', tip: 'nib', sticker: 'none' }, skin: '#7d4c2b', hair: 'side', coins: 50, needs: 'arjun', lines: { start: 'I have already calculated this.', win: 'As expected.', lose: 'Interesting. Again.' } },
  { id: 'vicky', name: 'Vicky', title: 'Classroom Champion', place: 'Teacher’s Desk', level: 'Hard', bio: 'Undefeated since Class 5. Has a pencil box full of other people’s rubbers.', habit: 'Leads your eraser, steals your spin.', build: { body: 'brick', tip: 'nib', sticker: 'king' }, spinBuild: { body: 'champ', tip: 'cap', sticker: 'king' }, skin: '#8f5932', hair: 'spike', coins: 90, needs: 'karthik', lines: { start: 'Say goodbye to that rubber.', win: 'Next!', lose: 'Best of seven. Now.' } },
]
export const opponent = (id: string) => OPPONENTS.find(o => o.id === id) ?? OPPONENTS[0]
export const buildFor = (o: Opponent, m: Mode) => (m === 'lastspin' && o.spinBuild) || o.build
