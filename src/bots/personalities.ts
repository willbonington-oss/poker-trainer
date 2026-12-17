export type BotId = 'tom' | 'lou' | 'max' | 'sam'

export interface Personality {
  id: BotId
  name: string
  tagline: string
  /** 0..1, how many hands it plays. */
  looseness: number
  /** 0..1, how often it bets or raises when it plays. */
  aggression: number
  /** 0..1, how often it bluffs with nothing. */
  bluff: number
  /** 0..1, how readily it folds medium hands to big bets. */
  foldToBet: number
}

export const PERSONALITIES: Record<BotId, Personality> = {
  tom: { id: 'tom', name: 'Tight Tom', tagline: 'Plays few hands. When he bets, believe him.', looseness: 0.15, aggression: 0.5, bluff: 0.03, foldToBet: 0.8 },
  lou: { id: 'lou', name: 'Loose Lou', tagline: 'Calls with anything. Do not bluff him.', looseness: 0.85, aggression: 0.2, bluff: 0.05, foldToBet: 0.1 },
  max: { id: 'max', name: 'Maniac Max', tagline: 'Bets and raises a lot. Trap him with good hands.', looseness: 0.65, aggression: 0.85, bluff: 0.4, foldToBet: 0.3 },
  sam: { id: 'sam', name: 'Solid Sam', tagline: 'A decent, balanced player.', looseness: 0.4, aggression: 0.55, bluff: 0.12, foldToBet: 0.5 },
}

export const BOT_ORDER: BotId[] = ['sam', 'lou', 'tom', 'max', 'sam', 'lou', 'tom', 'max']
