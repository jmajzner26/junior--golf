import type { Vector3, Weather } from '../shared/index.ts'
import { clamp } from '../shared/units.ts'

export const STEP = 1/240
export const RADIUS = .02135
export const GRAVITY = 9.80665
const mass = .04593
const area = Math.PI * RADIUS ** 2
const decay = Math.exp(-STEP / 24)

export function airDensity(weather: Weather) {
  const temperature = clamp(weather.temperatureC ?? 15, -50, 60)
  const altitude = clamp(weather.altitude ?? 0, -500, 6000)
  const pressure = 101325 * (1 - .0000225577 * altitude) ** 5.25588
  return clamp(weather.airDensity ?? pressure / (287.05 * (273.15 + temperature)), .5, 1.6)
}

export function initialVelocity(speed:number, angle:number, bearing:number):Vector3 {
  const horizontal = speed * Math.cos(angle)
  return {x:horizontal*Math.sin(bearing),y:speed*Math.sin(angle),z:-horizontal*Math.cos(bearing)}
}

// Empirical dimpled-ball coefficient curves. Drag opposes air-relative velocity.
// The spin axis is fixed in world space until contact. Positive tilt curves right.
export function flightModel(weather:Weather, bearing:number, tilt:number) {
  const k = .5 * airDensity(weather) * area / mass
  const ax = Math.cos(bearing)*Math.cos(tilt)
  const ay = -Math.sin(tilt)
  const az = Math.sin(bearing)*Math.cos(tilt)
  return (p:Vector3,v:Vector3,rpm:number) => {
    const x=v.x-weather.wind.x, y=v.y, z=v.z-weather.wind.z
    const speed = Math.hypot(x,y,z)
    const ratio = clamp(rpm * Math.PI/30 * RADIUS / Math.max(1,speed),0,.9)
    const drag = k * speed * (.212 + .16*ratio + .08/(1+Math.exp((speed-22)/4)))
    const lift = k * speed * .34 * (1 - Math.exp(-6*ratio))
    const dx = STEP * (lift*(ay*z-az*y) - drag*x)
    const dy = STEP * (lift*(az*x-ax*z) - drag*y - GRAVITY)
    const dz = STEP * (lift*(ax*y-ay*x) - drag*z)
    p.x += (v.x + dx*.5)*STEP
    p.y += (v.y + dy*.5)*STEP
    p.z += (v.z + dz*.5)*STEP
    v.x += dx
    v.y += dy
    v.z += dz
    return rpm*decay
  }
}

// Flat, calm reference for equipment fitting. Uses the gameplay integrator.
const stillAir = flightModel({wind:{x:0,z:0}},0,0)
export function referenceFlight(speed:number,launch:number,rpm:number) {
  const p = {x:0,y:0,z:0}
  const v = initialVelocity(speed,launch,0)
  let apex = 0
  for(let i=0;i<15/STEP;i++) {
    const y=p.y,z=p.z
    rpm = stillAir(p,v,rpm)
    apex = Math.max(apex,p.y)
    if(p.y<=0) return {carry:-z+(z-p.z)*y/(y-p.y || 1),apex}
  }
  throw new Error('Invalid club flight')
}

export function fitSpeed(range:number,launch:number,rpm:number) {
  let lo=0, hi=105
  for(let i=0;i<20;i++) {
    const speed=(lo+hi)/2
    if(referenceFlight(speed,launch,rpm).carry < range) lo=speed
    else hi=speed
  }
  return (lo+hi)/2
}
