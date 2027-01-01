import type { GreenReading, Point, Terrain, Vector3, Weather } from '../shared/index.ts'
import { clamp } from '../shared/units.ts'
import { materialAt } from './surfaces.ts'
import { GRAVITY, RADIUS } from './flight.ts'

export const CUP = 4.25 * .0254 / 2

export function slopes(terrain:Terrain,{x,z}:Point) {
  return {
    dx:(terrain.sample(x+.05,z).height-terrain.sample(x-.05,z).height)*10,
    dz:(terrain.sample(x,z+.05).height-terrain.sample(x,z-.05).height)*10
  }
}

export function readGreen(terrain:Terrain,p:Point,weather:Weather,stimp:number):GreenReading {
  const {dx,dz}=slopes(terrain,p)
  const magnitude=Math.hypot(dx,dz)
  const ground=terrain.sample(p.x,p.z)
  return {x:p.x,y:ground.height,z:p.z,gradient:{x:dx,z:dz},
    downhill:{x:-dx/(magnitude||1),z:-dz/(magnitude||1)},
    slopePercent:100*magnitude,resistance:materialAt(ground,weather,stimp).resistance,
    surface:ground.surface}
}

export function greenGrid(terrain:Terrain,center:Point,weather:Weather,stimp:number,
  radius=8,spacing=.5):GreenReading[] {
  if(![radius,spacing].every(Number.isFinite) || spacing<=0 || radius<0 || radius/spacing>100)
    throw new RangeError('Use a positive grid spacing and at most 201 samples per side')
  const grid:GreenReading[]=[]
  const n=Math.floor(radius/spacing)
  for(let row=-n;row<=n;row++) for(let col=-n;col<=n;col++) {
    grid.push(readGreen(terrain,{x:center.x+col*spacing,z:center.z+row*spacing},weather,stimp))
  }
  return grid
}

// A rolling ball must fall far enough during the available chord transit.
// Grazing entries have a shorter chord and a lower capture speed.
export function cupEntry(p:Point,v:Vector3,pin:Point) {
  const x=p.x-pin.x,z=p.z-pin.z
  const r=Math.hypot(x,z)
  if(r>CUP) return
  const speed=Math.hypot(v.x,v.z)
  const offset=Math.abs(x*v.z-z*v.x)/(speed||1)
  const chord=2*Math.sqrt(Math.max(0,CUP*CUP-offset*offset))
  const limit=chord*Math.sqrt(GRAVITY/(2*RADIUS))
  const edge=offset>CUP-RADIUS
  if(speed<=limit && (r<CUP-RADIUS || x*v.x+z*v.z<=0))
    return edge ? 'edgeCatch' : 'center'
  if(!edge || speed>2.3) {
    v.x*=.94
    v.z*=.94
    return 'rollOver'
  }
  // The far lip turns a glancing entry along the tangent. Lose energy,
  // retaining a small outward component so the ball can leave the rim.
  const nx=x/r,nz=z/r
  const along=v.x*nx+v.z*nz
  const retain=.48+.32*clamp(speed/2.3,0,1)
  v.x=retain*(v.x-1.25*along*nx)
  v.z=retain*(v.z-1.25*along*nz)
  return 'lipOut'
}
