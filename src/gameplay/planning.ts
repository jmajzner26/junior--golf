import type { GolfClub, PuttingSettings, ShotEstimate, ShotInput, ShotType } from '../shared/index.ts'
import { bearing, DEG, FOOT, distance } from '../shared/units.ts'
import { fairwayTarget } from './setup.ts'
import { roughProfile } from '../physics/surfaces.ts'
import { simulate } from '../physics/shot.ts'
import { meter, MIN_PRESS_MS, type SwingSetup } from './swing.ts'
import type { Hole } from '../shared/index.ts'

export const shotTypes:readonly ShotType[] = [
  'normal','punch','stinger','knockdown','chip','pitch','flop','explosion','putt'
]

export function selectClub(bag:readonly GolfClub[],type:ShotType,current:GolfClub) {
  if(type==='putt') return bag.find(c=>c.kind==='putter')
  const wedges=bag.filter(c=>c.kind==='wedge').sort((a,b)=>a.range-b.range)
  if(type==='flop') return wedges[0] ?? current
  if(type==='explosion') return wedges[1] ?? wedges[0] ?? current
  if((type==='pitch'||type==='chip') && current.kind!=='wedge') return wedges.at(-1) ?? current
  if(current.kind==='putter') return bag.find(c=>c.kind!=='putter')
  return current
}

interface Setup extends SwingSetup { hole:Hole; putting:PuttingSettings }

// Each range uses the full length of the meter. Short putts don't require a
// second click inside the key debounce interval.
function puttRange(club:GolfClub,left:number) {
  const range=[4,10,20,40].map(feet=>feet*FOOT).find(d=>d>=(left+.2)*1.3)
  return Math.min(club.range, range ?? club.range)
}

// All planning surfaces share the same weather, including the map and distance solver.
export function previewWeather({conditions,weather}:SwingSetup){
  return conditions.manualWind?{...weather,wind:{x:0,z:0}}:weather
}

export function plan(s:Setup, requested?:number, basis:'total'|'carry'='total') {
  const {ball,hole,golfer,conditions,putting}=s
  const weather=previewWeather(s)
  const club=golfer.clubs.find(c=>c.id===s.shot.clubId)!
  const puttingNow=club.kind==='putter'
  const left=distance(ball.position,hole.pin)
  const shot:ShotInput={...s.shot,hand:golfer.handedness ?? 'right',stimp:putting.stimp,
    type:puttingNow?'putt':s.shot.type ?? 'normal',
    puttRange:puttingNow && requested===undefined && s.shot.puttRange
      ? s.shot.puttRange : puttingNow?puttRange(club,Math.max(left,requested??0)):undefined}
  if(puttingNow) shot.shape=shot.trajectory=shot.backspin=0

  function preview(power:number) {
    return simulate(hole,ball,club,{...shot,timing:0,power},weather,undefined,undefined,true)
  }
  // Search with the selected forecast and the same terrain and collisions as the shot.
  // Retain the closest attainable distance across hazard/lie discontinuities.
  let best=preview(shot.power)
  // The shot bar targets first contact. Putts and existing total-distance plans use roll.
  const metric=basis==='carry' && !puttingNow?'carry':'distance'
  const target=requested ?? best.result[metric]
  if(requested!==undefined) {
    // Never suggest a power that needs a click faster than the input guard.
    let low=MIN_PRESS_MS*1.1/meter({...s,shot}).backswingMs+.001, high=1.10
    if(shot.power<low) best=preview(low)
    for(let i=0;i<12;i++) {
      const power=i===0?high:(low+high)/2
      const trial=preview(power)
      const diff=trial.result[metric]-target
      if(Math.abs(diff)<Math.abs(best.result[metric]-target)) best=trial
      if(Math.abs(diff)<(puttingNow?.003:.025)) break
      if(i===0 && diff<0) continue
      if(diff<0) low=power
      else high=power
    }
    shot.power=best.result.input.power
  }
  const swing=meter({...s,shot,conditions})
  const {result,landingPoint,finish}=best
  const grass=roughProfile(club,ball.lie??ball.surface)
  const error=(club.dispersion ?? DEG*2)*swing.difficulty*(grass?.spread??1)
  const estimate:ShotEstimate={
    targetDistance:target,requiredPower:shot.power,carry:result.carry,total:result.distance,
    rollout:distance(landingPoint,finish),landing:landingPoint,finish,
    dispersion:{lateral:Math.tan(error)*result.distance,
      longitudinal:result.distance*swing.difficulty*(puttingNow?.07:.045)*(grass?.depth??1),bearing:shot.bearing},
    reachable:Math.abs(result[metric]-target)<(puttingNow?.05:.5),
    elevation:hole.terrain.sample(hole.pin.x,hole.pin.z).height-hole.terrain.sample(ball.position.x,ball.position.z).height
  }
  return {shot,swing,estimate}
}

// A geometric target can be safe while the actual flight clips a tree,
// rolls through the fairway or falls into water. Try shorter clubs and
// routes only for an unsafe recommendation. Never steer a player's edit.
export function addressPlan(s:Setup,target?:number) {
  const initial=plan(s,target)
  const {hole,ball,golfer}=s
  const lie=({estimate:{finish:p}}:typeof initial)=>hole.terrain.sample(p.x,p.z).surface
  if(!['water','out'].includes(lie(initial)) || target!==undefined)return initial
  const left=distance(ball.position,hole.pin)
  const clubs=golfer.clubs.filter(c=>c.kind!=='putter' && c.range<left*1.18)
    .sort((a,b)=>b.range-a.range)
  let best=initial,progress=0
  for(const club of clubs){
    if(club.range*1.3<progress)break
    const aim=fairwayTarget(ball,hole,club.range+club.rollout)??hole.pin
    const line=bearing(ball.position,aim)
    for(const offset of [0,-.12,.12]){
      const shot={...s.shot,clubId:club.id,power:1,bearing:line+offset}
      const trial=plan({...s,shot})
      if(!['green','fairway','fringe'].includes(lie(trial)))continue
      const gain=left-distance(trial.estimate.finish,hole.pin)
      if(gain>progress){best=trial;progress=gain}
    }
  }
  return best
}
