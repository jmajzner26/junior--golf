import type { Course, GolfClub, Golfer, Terrain } from '../../shared/index.ts'
import { DEG, YARD } from '../../shared/units.ts'

export const length = 420 * YARD
export const bunkers = [
  [-19,78,6,13], [21,159,7,15], [-16,235,6,12],
  [16,267,5,11], [-13,length-10,5,7], [14,length+4,4,8]
]
export const center = (s: number) => 4*Math.sin(s/48)
export const width = (s: number) => 18+3*Math.cos(s/21)

export const terrain: Terrain = {
  sample(x,z) {
    const s = -z
    const d = Math.hypot(x,s-length)
    const surface = d<13 ? 'green' : d<14 ? 'fringe'
      : Math.abs(x)<5 && Math.abs(s)<5 ? 'tee'
      : bunkers.some(([a,b,w,h]) => ((x-a)/w)**2+((s-b)/h)**2<1) ? 'sand'
      : s>14 && s<length && Math.abs(x-center(s))<width(s) ? 'fairway'
      : Math.abs(x)>42 || s < -15 || s>length+30 ? 'out' : 'rough'
    return {height: 0, surface}
  }
}
export const course: Course = {
  id: 'pine-valley', name: 'Pine Valley',
  holes: [{id:'pine-1', number:1, par:4, length, tee:{x:0,z:0}, pin:{x:0,z:-length}, terrain}]
}

function club(id:string, name:string, kind:GolfClub['kind'], yards:number, angle:number, roll:number): GolfClub {
  return {id,name,kind,range:yards*YARD,launch:angle*DEG,rollout:roll*YARD}
}
export const golfer: Golfer = {
  id:'local', name:'Junior', attributes:{power:75,accuracy:75,shortGame:75,putting:75},
  clubs: [
    club('D','Driver','wood',255,18,18), club('3W','3 Wood','wood',225,21,14),
    club('5I','5 Iron','iron',186,26,9), club('7I','7 Iron','iron',163,30,7),
    club('8I','8 Iron','iron',147,33,5), club('9I','9 Iron','iron',135,36,4),
    club('PW','Pitching Wedge','wedge',119,40,3), club('SW','Sand Wedge','wedge',90,46,2),
    club('LW','Lob Wedge','wedge',60,50,1), club('P','Putter','putter',20,0,0)
  ]
}
