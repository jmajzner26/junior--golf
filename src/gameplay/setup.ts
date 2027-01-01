import type { GolfBall, GolfClub, Hole, ShotInput } from '../shared/index.ts'
import { bearing, clamp, distance } from '../shared/units.ts'
import { TourTerrain } from './courseTerrain.ts'
import { spine } from './venues.ts'

// Pick a fairway landing area instead of aiming straight through a dogleg.
// Keep this suggestion editable. Reset aim still faces the flag.
export function fairwayTarget(ball:GolfBall,hole:Hole,maxRange:number){
  if(!(hole.terrain instanceof TourTerrain)||hole.terrain.range||hole.par===3||
     distance(ball.position,hole.pin)<maxRange*.99)return
  const h=hole.terrain.design
  const start=-ball.position.z/h.run
  let best=Infinity,point
  for(let i=1;i<=32;i++){
    const u=start+(1-start)*i/34
    for(const offset of [0,-9,9,-18,18]){
      const p={x:spine(h,u)+offset,z:-h.run*u}
      const range=distance(ball.position,p)
      if(range>maxRange||range<maxRange*.42||hole.terrain.sample(p.x,p.z).surface!=='fairway')continue
      const score=maxRange-range+Math.abs(offset)*.59
      if(score>=best)continue
      // Prefer a line that stays clear of the inside corner on the way out.
      let blocked=false
      for(let j=1;j<10;j++){
        const f=j/10
        const d=Math.abs(ball.position.x*(1-f)+p.x*f-spine(h,start+(u-start)*f))
        if(d>h.width+10&&j<5){blocked=true;break}
      }
      if(blocked)continue
      best=score
      point=p
    }
  }
  return point
}

export function recommend(ball: GolfBall, hole: Hole, bag: readonly GolfClub[]): ShotInput {
  const putter = bag.find(c => c.kind === 'putter')
  const putting = (ball.surface === 'green' || ball.surface === 'fringe') && putter
  const shots = bag.filter(c => c.kind !== 'putter').sort((a,b) => a.range-b.range)
  const longest=shots.at(-1)
  const aim=(!putting&&longest?fairwayTarget(ball,hole,longest.range+longest.rollout):undefined)??hole.pin
  const left=distance(ball.position,aim)
  const club = putting || shots.find(c => c.range + c.rollout >= left) || shots.at(-1) || bag[0]
  const power = club.kind === 'putter' ? (left+0.16)/club.range : left/(club.range+club.rollout)
  return {clubId: club.id, bearing: bearing(ball.position,aim), power: clamp(Math.round(power*100)/100,0.01,1)}
}
