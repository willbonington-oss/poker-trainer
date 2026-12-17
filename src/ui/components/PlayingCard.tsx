import type { Card } from '../../engine/cards'
import { rankChar } from '../../engine/cards'

const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' } as const
const SUIT_NAME = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' } as const

export function PlayingCard({ card, faceDown, size = 'md' }: { card?: Card; faceDown?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  if (!card || faceDown) {
    return <div className={`card card-${size} card-back`} data-face="down" aria-label="Face-down card" />
  }
  const r = rankChar(card.rank)
  const red = card.suit === 'h' || card.suit === 'd'
  return (
    <div
      className={`card card-${size} ${red ? 'card-red' : 'card-black'}`}
      data-face="up"
      aria-label={`${r === 'T' ? '10' : r} of ${SUIT_NAME[card.suit]}`}
    >
      <span className="card-corner">
        {r === 'T' ? '10' : r}
        <span>{SUIT[card.suit]}</span>
      </span>
      <span className="card-pip">{SUIT[card.suit]}</span>
    </div>
  )
}
