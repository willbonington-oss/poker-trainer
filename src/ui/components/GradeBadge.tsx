import type { Grade } from '../../coach/grade'

const TEXT: Record<Grade, string> = { great: 'Great', ok: 'OK', mistake: 'Mistake' }

export function GradeBadge({ grade }: { grade: Grade }) {
  return <span className={`grade grade-${grade}`}>{TEXT[grade]}</span>
}
