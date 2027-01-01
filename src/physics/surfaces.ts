import type { GolfClub, Ground, LieType, Weather } from '../shared/index.ts'
import { clamp, DEG, FOOT } from '../shared/units.ts'

export const DEFAULT_STIMP = 10
const releaseSpeed = 6.4 * FOOT
export const greenResistance = (stimp=DEFAULT_STIMP) => releaseSpeed**2 / (2 * clamp(stimp,8,14) * FOOT)

// All contact is deterministic. A course can supply exposure and moisture per lie.
function material(speed:number, spin:number, restitution:number, grip:number, resistance:number) {
  return {speed,spin,restitution,grip,resistance}
}
const materials: Record<LieType, ReturnType<typeof material>> = {
  tee:       material(1,1,.25,.55,1.7),
  fairway:   material(1,1,.28,.51,1.65),
  firstCut:  material(.976,.87,.20,.61,2.4),
  rough:     material(.90,.69,.14,.72,3.6),
  deepRough: material(.68,.45,.06,.86,5.8),
  fringe:    material(.99,.95,.23,.56,1.3),
  green:     material(1,1,.19,.59,greenResistance()),
  sand:      material(.73,.58,.06,.88,6.7),
  wetSand:   material(.84,.76,.12,.77,4.6),
  drySand:   material(.72,.54,.045,.90,7),
  pineStraw: material(.88,.77,.18,.68,2.9),
  cartPath:  material(.94,.80,.68,.22,.40),
  water:     material(0,0,0,1,10),
  out:       material(0,0,0,1,10)
}

export function materialAt(g:Ground, weather:Weather, stimp=DEFAULT_STIMP) {
  const wet = clamp(g.moisture ?? weather.rain ?? 0,0,1)
  const lie = g.lie ?? (g.surface==='sand' ? wet>.5?'wetSand':'drySand' : g.surface)
  const m = materials[lie]
  const speedFactor=lie==='green'?DEFAULT_STIMP/clamp(stimp,8,14):1
  return {...m,lie,wet,resistance:clamp((g.resistance ?? m.resistance*(1+.25*wet))*speedFactor,.15,12),
    restitution:m.restitution*(1-.28*wet)}
}

export function lieContact(club:GolfClub,g:Ground,weather:Weather) {
  const {lie,speed,spin,wet} = materialAt(g,weather)
  const grass = lie==='rough' || lie==='firstCut' || lie==='deepRough'
  const exposure=clamp(g.exposure ?? .5,0,1)
  const flyer = grass && lie!=='deepRough' && exposure>.76 && club.kind!=='putter'
  const trapped = grass ? Math.max(0,.5-exposure) : 0
  const long = club.kind==='wood' ? 1.35 : club.kind==='wedge' ? .75 : 1
  const launchDelta = flyer ? 2.8*DEG : -trapped*6*DEG
  return {
    flyer, launchDelta,
    speed: flyer ? 1.025 : clamp(1-(1-speed+trapped*.35)*long,0,1),
    spin: (flyer ? .50 : spin)*(1-.18*wet),
    interference: grass ? (1-exposure)*.6 : 0
  }
}
