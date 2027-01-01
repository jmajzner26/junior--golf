import type { DropOption, Ground, Hole, Point, ShotResult } from '../shared/index.ts'
import { distance } from '../shared/units.ts'
import { blocked } from '../physics/trees.ts'

export function penalty(g:Ground) {
  return g.penaltyArea ?? (g.surface==='water' ? 'red' : undefined)
}

export function crossing(hole:Hole,a:Point,b:Point) {
  let lo=a, hi=b
  for(let i=0;i<16;i++) {
    const m={x:(lo.x+hi.x)/2,z:(lo.z+hi.z)/2}
    if(penalty(hole.terrain.sample(m.x,m.z))) hi=m
    else lo=m
  }
  return {x:hi.x,z:hi.z}
}

type Reason = NonNullable<ShotResult['relief']>['reason'] | 'unplayable'

// Return legal, stationary sample spots for the game to offer. Distances use the
// longest non-putter in the player's bag. Replay uses the exact previous spot.
export function drops(hole:Hole,reason:Reason,ref:Point,previous:Point,clubLength:number) {
  const options:DropOption[]=[]
  const {terrain,pin}=hole
  const g=terrain.sample(ref.x,ref.z)
  if(reason==='unplayable' && (penalty(g) || g.surface==='out')) return options
  const bunker=reason==='unplayable' && g.surface==='sand'
  const radius=distance(pin,ref)
  if(reason!=='out' && radius>0) {
    const ux=(ref.x-pin.x)/radius,uz=(ref.z-pin.z)/radius
    function offer(method:DropOption['method'],along:number,across=0) {
      const position={x:ref.x+ux*along-uz*across,z:ref.z+uz*along+ux*across}
      const land=terrain.sample(position.x,position.z)
      if(land.noDrop || land.surface==='out' || penalty(land) || distance(pin,position)<radius ||
          blocked(terrain,position)) return false
      if(bunker) {
        if(method==='outsideBunker' ? land.surface==='sand'
          : land.surface!=='sand' || land.bunkerId!==g.bunkerId) return false
      }
      options.push({method,position,penalty:method==='outsideBunker'?2:1})
      return true
    }
    if(reason!=='yellow') {
      for(const side of [-1,1]) {
        for(let i=0;i<10;i++) {
          const d=(1.94-i*.18)*clubLength
          if(offer('lateral',d*.3,d*.95*side)) break
        }
      }
    }
    let found=false, outside=!bunker
    for(let d=.25;d<=600 && !(found && outside);d+=.25) {
      if(!found) found=offer('backOnLine',d)
      if(!outside) outside=offer('outsideBunker',d)
    }
  }
  options.push({method:'replay',position:{x:previous.x,z:previous.z},penalty:1})
  return options
}
