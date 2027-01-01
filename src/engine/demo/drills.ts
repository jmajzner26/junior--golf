import type { Course, Terrain } from '../../shared/index.ts'
import { FOOT } from '../../shared/units.ts'
import { course, terrain } from './fixture.ts'

export const drills = {
  course: 'Play hole',
  uphill: 'Uphill • 24 ft',
  downhill: 'Downhill • 24 ft',
  double: 'Double break • 30 ft',
  fringe: 'Fringe • 44 ft',
  short: 'Tap-in • 18 in'
}
export type Drill = keyof typeof drills

export function practiceCourse(mode:Drill):Course {
  if(mode==='course') return course
  const original=course.holes[0]
  const length=FOOT*({uphill:24,downhill:24,double:30,fringe:44,short:1.5}[mode])
  const {pin}=original
  const puttingTerrain:Terrain={...terrain,sample(x,z) {
    const g=terrain.sample(x,z)
    const dz=z-pin.z
    const blend=Math.max(0,Math.min(1,(16-Math.hypot(x,dz))/4))
    const rise=mode==='double'?.026*x*Math.sin(2*Math.PI*dz/length):
      mode==='uphill'?-.025*dz:mode==='downhill'?.025*dz:0
    return {...g,height:g.height+rise*blend}
  }}
  return {id:'practice-'+mode,name:'Putting green',holes:[{...original,
    id:mode,tee:{x:pin.x,z:pin.z+length},length,par:2,terrain:puttingTerrain}]}
}
