import type { Ground, Terrain, Vector3, Weather } from '../shared/index.ts'
import { clamp } from '../shared/units.ts'
import { GRAVITY, STEP } from './flight.ts'
import { materialAt } from './surfaces.ts'

import { slopes } from './green.ts'

// Split the incoming velocity into local tangent and normal components. Both
// multipliers are bounded so a collision cannot supply extra kinetic energy.
export function bounce(terrain:Terrain,p:Vector3,v:Vector3,g:Ground,weather:Weather,
  spin:number,runout:number,count:number) {
  const {dx,dz}=slopes(terrain,p)
  const n=Math.hypot(dx,1,dz)
  const nx=-dx/n, ny=1/n, nz=-dz/n
  const speed=Math.hypot(v.x,v.y,v.z)
  const incoming=Math.max(0,-(nx*v.x+ny*v.y+nz*v.z))
  const angle=Math.asin(clamp(incoming/(speed || 1),0,1))
  const m=materialAt(g,weather)
  const braking=clamp(spin/10000,0,1)*.25
  const grip=m.grip*(.64+.36*Math.min(1,incoming/10))
  const tangent=clamp((1-grip-braking)*Math.sqrt(runout),.035,.96)
  const rebound=incoming*m.restitution/Math.sqrt(1+.04*incoming)
  const hop=rebound>.58 && count<8 ? rebound : 0
  v.x=(v.x+incoming*nx)*tangent+hop*nx
  v.y=(v.y+incoming*ny)*tangent+hop*ny
  v.z=(v.z+incoming*nz)*tangent+hop*nz
  return {angle,airborne:hop>0}
}

// Rolling sphere inertia reduces gravitational acceleration along the tangent.
// Clamp the friction impulse at zero to avoid sign flips and endless creep.
export function roll(terrain:Terrain,p:Vector3,v:Vector3,g:Ground,weather:Weather,stimp?:number) {
  const {dx,dz}=slopes(terrain,p)
  const norm2=1+dx*dx+dz*dz
  const a=-5/7*GRAVITY/norm2
  const loss=materialAt(g,weather,stimp).resistance/Math.sqrt(norm2)
  const x=v.x,z=v.z
  v.x+=a*dx*STEP
  v.z+=a*dz*STEP
  const speed=Math.hypot(v.x,v.z,dx*v.x+dz*v.z)
  const factor=Math.max(0,1-loss*STEP/(speed||1))
  v.x*=factor
  v.z*=factor
  v.y=v.x*dx+v.z*dz
  p.x+=(x+v.x)*STEP/2
  p.z+=(z+v.z)*STEP/2
  return factor===0 || speed<1e-8
}
