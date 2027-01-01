import type { GolfBall, GolfClub, Hole, Point, ShotInput, ShotResult, Strike, SurfaceType, Weather } from '../shared/index.ts'
import { DEG, distance } from '../shared/units.ts'
import { GRAVITY as G, GREEN_RESISTANCE, lieFactor, stockSpeed } from './strike.ts'

export const RADIUS = 0.02135
export const CUP = 0.054
export const STEP = 1/120
const friction: Record<SurfaceType,number> = {
  green:GREEN_RESISTANCE, fringe:1.2, fairway:1.8, rough:3.6, tee:1.8, sand:7, out:5, water:10
}
const zero = () => ({x:0,y:0,z:0})

export function atRest(hole: Hole, point: Point): GolfBall {
  const {x,z} = point
  const {height,surface} = hole.terrain.sample(x,z)
  return {position:{x,y:height+RADIUS,z}, velocity:zero(), surface, motion:'rest'}
}

export interface Path {
  frames: GolfBall[]
  landing: number
  result: ShotResult
}

// A segment test prevents fast putts from skipping the entire cup in one step.
function crossesCup(a: Point, b: Point, pin: Point) {
  const dx = b.x-a.x, dz = b.z-a.z
  const t = Math.max(0,Math.min(1,((pin.x-a.x)*dx+(pin.z-a.z)*dz)/(dx*dx+dz*dz || 1)))
  return Math.hypot(a.x+t*dx-pin.x,a.z+t*dz-pin.z) <= CUP-RADIUS
}

export function simulate(hole: Hole, ball: GolfBall, club: GolfClub, input: ShotInput, weather: Weather, strike?: Strike): Path {
  const start = ball.position
  const putt = club.kind === 'putter'
  const angle = strike?.launchDirection ?? input.bearing+(input.timing ?? 0)*DEG*(putt ? 3 : 8)
  const lie = lieFactor(ball.surface)
  const speed = strike?.ballSpeed ?? stockSpeed(club,input.power,ball.surface)
  const launch = strike?.launchAngle ?? club.launch
  const spin = Math.sin(strike?.spinAxis ?? 0)
  let vx = Math.sin(angle)*speed*Math.cos(launch)
  let vz = -Math.cos(angle)*speed*Math.cos(launch)
  let vy = speed*Math.sin(launch)
  let flying = !putt, landing = 0, penalty = 0
  const frames: GolfBall[] = [ball]
  let current = ball
  for(let i=1; i<=30/STEP; i++) {
    const p = current.position
    let x = p.x, y = p.y, z = p.z
    if(flying) {
      // Rotate the horizontal velocity without adding energy. Spin fades in flight.
      if (spin) {
        const turn = .18 * spin * Math.exp(-.22*i*STEP) * STEP
        const initialX = vx
        vx = initialX*Math.cos(turn) - vz*Math.sin(turn)
        vz = initialX*Math.sin(turn) + vz*Math.cos(turn)
      }
      vx += weather.wind.x*0.1*STEP
      vz += weather.wind.z*0.1*STEP
      x += vx*STEP
      z += vz*STEP
      y += vy*STEP-0.5*G*STEP**2
      vy -= G*STEP
    } else {
      const ground = hole.terrain.sample(x,z)
      const v = Math.hypot(vx,vz)
      const loss = Math.max(0.1,ground.resistance ?? friction[ground.surface])
      const dt = Math.min(STEP,v/loss)
      const fraction = Math.max(0,1-loss*dt/(v || 1))
      x += vx*dt*(1+fraction)/2
      z += vz*dt*(1+fraction)/2
      vx *= fraction
      vz *= fraction
    }
    const {height,surface} = hole.terrain.sample(x,z)
    if(flying && y<=height+RADIUS) {
      flying = false
      landing = i
      // Convert landing energy to a calibrated runout, losing speed in sand.
      const rollout = club.rollout*input.power*lie*(strike?.rolloutFactor ?? 1)
      const factor = Math.sqrt(2*friction.fairway*rollout)/(Math.hypot(vx,vz)||1)
      vx *= factor
      vz *= factor
      vy = 0
    }
    if(!flying) y = height+RADIUS
    current = {position:{x,y,z},velocity:{x:vx,y:vy,z:vz},motion:flying?'flight':'roll',surface}
    frames.push(current)
    if(flying) continue
    if(surface==='water' || surface==='out') {
      penalty = 1
      break
    }
    const v = Math.hypot(vx,vz)
    if(surface==='green' && v<=1.55 && crossesCup(i===landing ? current.position : p,current.position,hole.pin)) {
      current = atRest(hole,hole.pin)
      current.motion = 'holed'
      current.position.y -= 0.11
      break
    }
    if(v<0.001) break
  }
  const holed = current.motion==='holed'
  const end = penalty ? ball : holed ? current : atRest(hole,current.position)
  const result = {
    input,start,end,holed,penalty,strike,duration:(frames.length-1)*STEP,
    carry:distance(start,frames[landing].position), distance:distance(start,current.position)
  }
  return {frames,landing,result}
}
