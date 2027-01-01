import type { GolfBall, GolfClub, Hole, Point, ShotInput, ShotResult, Strike, Weather } from '../shared/index.ts'
import { distance } from '../shared/units.ts'
import { crossing, drops, penalty } from '../gameplay/relief.ts'
import { flightModel, initialVelocity, RADIUS, STEP } from './flight.ts'
import { stance } from './stance.ts'
import { bounce, roll } from './ground.ts'
import { contact, deliver } from './strike.ts'
import { treeCollisions } from './trees.ts'
import { CUP, cupEntry } from './green.ts'

export { RADIUS, STEP, CUP }
const zero = () => ({x:0,y:0,z:0})

export function atRest(hole: Hole, point: Point): GolfBall {
  const {x,z} = point
  const {height,surface,lie} = hole.terrain.sample(x,z)
  return {position:{x,y:height+RADIUS,z}, velocity:zero(), surface, lie, motion:'rest'}
}

export interface Path {
  frames: GolfBall[]
  landing: number
  landingPoint: Point
  finish: Point
  result: ShotResult
}

// Preview measures the uninterrupted finish, even for a line through the cup.
export function simulate(hole:Hole,ball:GolfBall,club:GolfClub,input:ShotInput,weather:Weather,
  measured?:Strike,clubLength=45.5*.0254,preview=false,unevenLies=false):Path {
  const {terrain,pin}=hole
  const start=ball.position
  const p={...start}
  let g=terrain.sample(p.x,p.z)
  const timing=input.timing ?? 0
  let strike=measured ?? deliver(contact(club,g,weather,input.power,input.bearing,input.hand??'right',timing,
    timing*125,Math.abs(timing)>.64?'Poor':Math.abs(timing)>.36?'Good':Math.abs(timing)>.16?'Excellent':'Perfect'),club,input,g)
  if(unevenLies && !preview && club.kind!=='putter'){
    const {offset}=stance(terrain,start,input.bearing,input.hand??'right',club)
    if(offset)strike={...strike,launchDirection:strike.launchDirection+offset}
  }
  const {launchAngle,launchDirection,ballSpeed,spinAxis}=strike
  const spinRate=strike.spinRate ?? club.spinRate ?? 0
  const v=initialVelocity(ballSpeed,launchAngle,launchDirection)
  const fly=flightModel(weather,launchDirection,spinAxis)
  const tree=treeCollisions(terrain)
  const frames:GolfBall[]=[ball]
  let airborne=club.kind!=='putter',holed=false,stopped=false
  let spin=spinRate,landing=0,landingAngle=0,apex=0,carry=0,bounces=0,treeHits=0
  let entry:Point=start
  let landingPoint:Point=start, cupOutcome:ShotResult['cupOutcome']
  let atRim=false, steps=0

  for(let i=1;i<=30/STEP;i++) {
    steps=i
    const old={...p}
    const previous=g
    if(airborne) spin=fly(p,v,spin)
    else stopped=roll(terrain,p,v,g,weather,input.stimp)
    if(tree(old,p,v)) {
      treeHits++
      spin*=.6
    }
    g=terrain.sample(p.x,p.z)
    if(penalty(g) && !penalty(previous)) entry=crossing(hole,old,p)
    const floor=g.height+RADIUS
    const touched=airborne && p.y<=floor
    if(touched) {
      // Interpolate first surface crossing within the step, including rising slopes.
      const gap=Math.max(0,old.y-previous.height-RADIUS)
      const fraction=gap/(gap+floor-p.y || 1)
      p.x=old.x+(p.x-old.x)*fraction
      p.z=old.z+(p.z-old.z)*fraction
      g=terrain.sample(p.x,p.z)
      p.y=g.height+RADIUS
      const impact=bounce(terrain,p,v,g,weather,spin,strike.rolloutFactor,bounces)
      if(!landing) {
        landing=i
        landingPoint={x:p.x,z:p.z}
        carry=distance(start,p)
        landingAngle=impact.angle
      }
      airborne=impact.airborne && g.surface!=='water'
      if(airborne) bounces++
      spin*=.28
    }
    if(!airborne) {
      p.y=g.height+RADIUS
      if(g.surface==='water') stopped=true
      if(!preview && g.surface==='green') {
        if(atRim && distance(p,pin)>CUP+RADIUS) atRim=false
        const entry=!atRim && cupEntry(p,v,pin)
        if(entry) {
          atRim=true
          cupOutcome=entry
          if(entry==='center' || entry==='edgeCatch') {
            p.x=pin.x
            p.z=pin.z
            holed=true
            stopped=true
          }
        }
      }
    }
    apex=Math.max(apex,p.y-start.y)
    if(!preview) frames.push({position:{...p},velocity:{...v},motion:airborne?'flight':'roll',
      surface:g.surface,lie:g.lie,spinRate:spin})
    if(stopped) break
  }

  // A dry lie inside a marked area is playable. Offer relief, but only move
  // the ball automatically when it is submerged or out of bounds.
  const reason=preview ? undefined : g.surface==='out' ? 'out' : penalty(g)
  const reference=reason==='out'?p:entry
  const relief:ShotResult['relief']=reason ? {reason,reference,options:drops(hole,reason,reference,start,clubLength)} : undefined
  const mandatory=g.surface==='out' || g.surface==='water'
  const drop=mandatory ? relief?.options.find(o=>o.method==='backOnLine') ?? relief?.options[0] : undefined
  const end=atRest(hole,drop?.position ?? p)
  if(holed) {
    end.motion='holed'
    end.position.y-=.11
  }
  const lateralMiss=(p.x-start.x)*Math.cos(input.bearing)+(p.z-start.z)*Math.sin(input.bearing)
  // Only report a big miss when it actually bent away from the launch line.
  // Short, low shots and a countering wind can take most of that curve out.
  if(strike.shape==='hook'||strike.shape==='slice'){
    const bend=((landingPoint.x-start.x)*Math.cos(launchDirection)
      +(landingPoint.z-start.z)*Math.sin(launchDirection))*Math.sign(spinAxis)
    if(bend<Math.max(3,carry*.065)){
      const shape=bend>Math.max(.5,carry*.015) ? (strike.shape==='hook'?'draw':'fade')
        : (launchDirection-input.bearing)*(input.hand==='left'?-1:1)<0?'pull':'push'
      strike={...strike,shape}
    }
  }
  const result:ShotResult={
    input,start,end,landing:landingPoint,holed,cupOutcome,penalty:drop?.penalty ?? 0,relief,duration:steps*STEP,
    carry,distance:distance(start,p),apex,lateralMiss,landingAngle,launchAngle,
    ballSpeed,spinRate,strike,bounces,treeHits
  }
  return {frames,landing,landingPoint,finish:{x:p.x,z:p.z},result}
}
