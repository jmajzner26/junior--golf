import type { Hole, GameEvents } from '../shared/index.ts'

export type Scores = Readonly<Record<string, number | undefined>>

export function record(scores: Scores, result: GameEvents['holeCompleted']): Scores {
  return { ...scores, [result.holeId]: result.strokes }
}

export function totals(holes: readonly Hole[], scores: Scores) {
  let strokes = 0, par = 0, played = 0, relative = 0
  for (const hole of holes) {
    par += hole.par
    const score = scores[hole.id]
    if (score === undefined) continue
    strokes += score
    relative += score - hole.par
    played++
  }
  return { strokes, par, played, relative }
}

export function signed(score: number) {
  return score === 0 ? 'E' : score > 0 ? '+' + score : String(score)
}

export function resultName(score: number, par: number) {
  if (score === 1) return 'Hole in one'
  const names: Record<number, string> = {
    [-3]: 'Albatross', [-2]: 'Eagle', [-1]: 'Birdie', 0: 'Par',
    1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey'
  }
  return names[score - par] ?? signed(score - par)
}
