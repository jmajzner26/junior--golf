import type { GolfClub, Point, Terrain } from '../shared/index.ts'
import { clamp, DEG } from '../shared/units.ts'

// Across the stance, positive grade means the ground rises to screen right.
// A left-handed player stands on the opposite side of the ball.
export function stance(terrain:Terrain,p:Point,bearing:number,hand:'left'|'right',club:GolfClub){
  const side=hand==='left'?-1:1
  const reach=clamp((club.length??1)*.78,.55,.95)
  const x=p.x-side*reach*Math.cos(bearing),z=p.z-side*reach*Math.sin(bearing)
  const ground=terrain.sample(p.x,p.z)
  const grade=club.kind==='putter'||ground.surface==='tee'?0:
    (ground.height-terrain.sample(x,z).height)/reach
  const above=grade>0
  // Tilt of the face sends lofted shots farther downhill. Fade in after
  // the first 1% to ignore tiny variations in the turf.
  const slope=Math.sign(grade)*Math.max(0,Math.abs(grade)-.01)
  const offset=clamp(-side*slope*Math.tan(clamp(club.launch,.15,1)),-6*DEG,6*DEG)
  return {grade,above,offset,aim:offset>0?'left':'right'}
}
