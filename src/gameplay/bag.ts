import type { GolfClub, Golfer } from '../shared/index.ts'
import { DEG, YARD, clamp } from '../shared/units.ts'
import { referenceFlight } from '../physics/flight.ts'
import { greenResistance } from '../physics/surfaces.ts'

export interface FittedClub extends GolfClub {
  fittedPower:number
  loft:number
  length:number
  ballSpeed:number
  spinRate:number
  forgiveness:number
  dispersion:number
  shotHeight:number
}

function fit(id:string, name:string, kind:GolfClub['kind'], carry:number, loft:number,
  inches:number, launch:number, speed:number, spinRate:number, forgiveness:number,
  dispersion:number, shotHeight:number, rollout:number):FittedClub {
  return {id,name,kind,fittedPower:75,range:carry*YARD,loft:loft*DEG,length:inches*.0254,
    launch:launch*DEG,ballSpeed:speed,spinRate,forgiveness,dispersion:dispersion*DEG,
    shotHeight,rollout:rollout*YARD}
}

// Speeds fitted to calm sea-level air at 15 C. Putter range is green roll.
const stock = [
  fit('D','Driver','wood',280,9,45.5,12,77.692,2350,.82,2.8,29.91,19),
  fit('3W','3 Wood','wood',255,15,43,13,68.235,3250,.78,2.5,31.93,14),
  fit('5W','5 Wood','wood',235,18,42,14.5,62.719,3950,.81,2.3,33.25,11),
  fit('4I','4 Iron','iron',215,22,38.5,15,58.212,4500,.68,2.2,30.69,9),
  fit('5I','5 Iron','iron',202,25,38,16,55.487,5100,.72,2.1,30.51,8),
  fit('6I','6 Iron','iron',188,28,37.5,17,52.715,5700,.76,2,29.37,7),
  fit('7I','7 Iron','iron',175,32,37,18.5,50.374,6500,.80,1.9,29.15,6),
  fit('8I','8 Iron','iron',162,36,36.5,20,48.072,7300,.83,1.8,28.27,5),
  fit('9I','9 Iron','iron',149,40,36,22,45.777,8100,.86,1.7,27.58,4),
  fit('PW','PW','wedge',136,45,35.75,25,43.574,9000,.87,1.6,27.8,3),
  fit('50','50° Wedge','wedge',120,50,35.5,28,40.32,9650,.86,1.5,25.94,2),
  fit('54','54° Wedge','wedge',105,54,35.25,31,37.091,10100,.84,1.45,23.86,2),
  fit('60','60° Wedge','wedge',85,60,35,35,32.524,10500,.74,1.4,20.44,1),
  fit('P','Putter','putter',20,3,34,0,Math.sqrt(2*greenResistance()*20*YARD),0,.9,1,0,0)
]

// Refit on career attribute changes, never accumulate gains from a previous fit.
export function advancedBag(power=75): FittedClub[] {
  const gain = (clamp(power,0,100)-75)*.003
  return stock.map(c=>{
    if(!gain || c.kind==='putter') return {...c}
    const ballSpeed=c.ballSpeed*(1+gain*(c.kind==='wedge'?.55:1))
    const flight=referenceFlight(ballSpeed,c.launch,c.spinRate)
    return {...c,ballSpeed,range:flight.carry,shotHeight:flight.apex,fittedPower:power}
  })
}

/** Refit only the marked stock clubs. User-supplied equipment keeps its own calibration. */
export function fitGolfer(golfer:Golfer):Golfer {
  const power=golfer.attributes.power
  const stale=(c:GolfClub)=>c.kind!=='putter' && 'fittedPower' in c && c.fittedPower!==power
  if(!golfer.clubs.some(stale)) return golfer
  const updated=advancedBag(power)
  return {...golfer,clubs:golfer.clubs.map(c=>stale(c)?updated.find(u=>u.id===c.id) ?? c:c)}
}
