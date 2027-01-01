import type { GolfClub, Ground, ShotInput, Strike, SurfaceType, SwingMeter, Weather } from '../shared/index.ts'
import { DEG, clamp } from '../shared/units.ts'
import { impactGrade } from '../gameplay/swing.ts'
import { fitSpeed } from './flight.ts'
import { greenResistance, lieContact } from './surfaces.ts'

const nominalSpeed = new WeakMap<GolfClub, number>()
function fullSpeed(club:GolfClub,spin:number) {
  if (club.ballSpeed !== undefined) return club.ballSpeed
  if (club.kind==='putter') return Math.sqrt(2*greenResistance()*club.range)
  let speed=nominalSpeed.get(club)
  if(speed===undefined) {
    speed=fitSpeed(club.range,club.launch,spin)
    nominalSpeed.set(club,speed)
  }
  return speed
}

// Classify the net curve after combining swing error and intended shape.
// A push/pull describes the start line when very little sidespin remains.
function shotShape(axis:number,start:number,hand:'left'|'right',mistimed:boolean):Strike['shape'] {
  const sign=hand==='left'?-1:1
  if(mistimed && Math.abs(axis)>=14*DEG) return axis*sign<0?'hook':'slice'
  if(Math.abs(axis)>=3*DEG) return axis*sign<0?'draw':'fade'
  if(!mistimed || Math.abs(start)<.05*DEG) return 'straight'
  return start*sign<0?'pull':'push'
}

export function contact(club:GolfClub, ground:Ground, weather:Weather, power:number,
  bearing:number, hand:'left'|'right', miss:number, errorMs:number, grade:Strike['grade']):Strike {
  const putt=club.kind==='putter'
  const lie=lieContact(club,ground,weather)
  const spin=club.spinRate ?? (putt?0:club.kind==='wood'?3000:club.kind==='iron'?6200:9000)
  const severityFactor = 1 + (.82-(club.forgiveness ?? .82))*.8 + lie.interference
  const magnitude = Math.abs(miss)
  const quality = 1/(1+.55*miss*miss*severityFactor)
  const severity = 1-quality
  const direction = (hand==='left' ? -1 : 1)*Math.tanh(miss)
  const dispersion = club.dispersion ?? (putt?1:2.8)*DEG
  const faceAngle = direction*lie.spread*dispersion*(putt?3.7:2.8)*(putt?.64+.36*severity:1-quality*.7)*severityFactor
  const launchDirection = bearing+faceAngle*(putt?.95:.78)
  // Preserve small pushes and pulls, then let a badly open or closed face
  // tilt the lift force sideways. The ramp is continuous at both ends.
  const t = clamp((severity-.075)/.275,0,1)
  const tilt = 42*severity + 28*t*t*(3-2*t)
  const spinAxis = putt ? 0 : direction*Math.min(54,tilt)*DEG
  const early = errorMs<0
  const loss = putt?.38:early?.66:.39
  const ballSpeed = fullSpeed(club,spin)*Math.pow(power,putt?.5:club.kind==='wood'?.64:.55)
    *lie.speed*(1-loss*severity)
  const launchAngle = putt ? 0 : clamp((club.launch+lie.launchDelta)*(1-severity*(early?.25:.78)),.01,1.5)
  const spinRate = spin*power**.62*lie.spin*(1-.65*severity)
  const rolloutFactor = putt?1:early?1-.91*severity:1+1.5*severity
  const contact = putt || magnitude<=1 ? 'center':early?'fat':'thin'
  const shape = shotShape(spinAxis,launchDirection-bearing,hand,magnitude>.16)
  return {errorMs,grade,quality,contact,shape,faceAngle,launchDirection,launchAngle,
    spinAxis,spinRate,ballSpeed,rolloutFactor,flyer:lie.flyer}
}

/** Apply the planned delivery to the actual strike. All directional errors
 * survive this transformation, including when the player shapes against them. */
export function deliver(base:Strike, club:GolfClub, input:ShotInput, ground:Ground):Strike {
  if(club.kind==='putter') {
    const scale=Math.sqrt((input.puttRange ?? club.range)/club.range)
    return {...base,ballSpeed:base.ballSpeed*scale}
  }
  const curve=clamp(input.shape ?? 0,-1,1)
  const handed=curve*(input.hand==='left'?-1:1)
  const height=clamp(input.trajectory ?? 0,-1,1)
  const backspin=clamp(input.backspin ?? 0,-1,1)
  let speed=1,spin=1,run=1,launch=base.launchAngle
  switch(input.type) {
    case 'punch': speed=.74; launch*=.53; spin=.56; run=1.28; break
    case 'stinger': speed=.97; launch*=.43; spin=.68; run=1.38; break
    case 'knockdown': speed=.89; launch*=.76; spin=.88; run=1.05; break
    case 'chip': speed=.39; launch=Math.min(17*DEG,launch*.56); spin=.36; run=1.35; break
    case 'pitch': speed=.69; launch+=6*DEG; spin=.82; run=.77; break
    case 'flop': speed=.55; launch=Math.min(68*DEG,launch+27*DEG); spin=.94; run=.44; break
    case 'explosion':
      speed=ground.surface==='sand'?.66:.46
      launch=Math.min(62*DEG,launch+19*DEG)
      spin=.83
      run=.64
      break
  }
  const spinAxis=clamp(base.spinAxis+handed*22*DEG,-60*DEG,60*DEG)
  const start=-handed*1.25*DEG
  return {...base,launchAngle:clamp(launch+height*7*DEG,2*DEG,75*DEG),
    launchDirection:base.launchDirection+start,faceAngle:base.faceAngle+start,
    spinAxis,spinRate:Math.min(13500,(base.spinRate??0)*spin*(1+.38*backspin+.08*height)),
    ballSpeed:base.ballSpeed*speed*(1-.04*Math.abs(height)-.025*Math.abs(backspin)),
    rolloutFactor:base.rolloutFactor*run*(1-.32*backspin-.16*height),
    shape:curve ? shotShape(spinAxis,base.launchDirection+start-input.bearing,
      input.hand??'right',base.shape!=='straight') : base.shape}
}

export function resolveStrike(club:GolfClub, surface:SurfaceType, bearing:number,
  hand:'left'|'right', swing:SwingMeter, errorMs:number, ground:Ground={surface,height:0},
  weather:Weather={wind:{x:0,z:0}},input?:ShotInput):Strike {
  const base=contact(club,ground,weather,swing.power,bearing,hand,errorMs*swing.difficulty/125,
    errorMs,impactGrade(errorMs,swing.windowsMs))
  return deliver(base,club,{clubId:club.id,bearing,power:swing.power,type:swing.shotType,...input,hand},ground)
}
