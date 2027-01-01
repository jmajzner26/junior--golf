import type { GolfBall, GolfClub, Hole, ShotInput } from '../shared/index.ts'
import { bearing, clamp, distance } from '../shared/units.ts'

export function recommend(ball: GolfBall, hole: Hole, bag: readonly GolfClub[]): ShotInput {
  const left = distance(ball.position, hole.pin)
  const putter = bag.find(c => c.kind === 'putter')
  const putting = (ball.surface === 'green' || ball.surface === 'fringe') && putter
  const shots = bag.filter(c => c.kind !== 'putter').sort((a,b) => a.range-b.range)
  const club = putting || shots.find(c => c.range + c.rollout >= left) || shots.at(-1) || bag[0]
  const power = club.kind === 'putter' ? (left+0.16)/club.range : left/(club.range+club.rollout)
  return {clubId: club.id, bearing: bearing(ball.position,hole.pin), power: clamp(Math.round(power*100)/100,0.01,1)}
}
