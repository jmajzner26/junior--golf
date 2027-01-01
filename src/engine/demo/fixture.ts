import type { Course, Golfer, Terrain } from '../../shared/index.ts'
import { YARD } from '../../shared/units.ts'
import { advancedBag } from '../../gameplay/bag.ts'
import { treeIndex } from '../../physics/trees.ts'

export const length = 420 * YARD
export const bunkers = [
  [-19,78,6,13], [21,159,7,15], [-16,235,6,12],
  [16,267,5,11], [-13,length-10,5,7], [14,length+4,4,8]
]
export const center = (s: number) => 4*Math.sin(s/48)
export const width = (s: number) => 18+3*Math.cos(s/21)
const pond=(x:number,s:number)=>((x-28)/10)**2+((s-222)/36)**2<1
const path=(x:number,s:number)=>Math.abs(x+30+4*Math.sin(s/58))<1.4
let seed=98
function random() {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}

export const trees=Array.from({length:740},(_,i)=>{
  const x=(i%2===0?-1:1)*(22+random()*58)
  const z=25-random()*460
  const height=5+random()*10
  const evergreen=random()>.34
  return {x,z,baseY:0,height,evergreen,trunkRadius:height*.022,
    crownBase:height*(evergreen?.17:.4),crownRadius:height*(evergreen?.145:.26)}
}).filter(t=>!pond(t.x,-t.z) && !path(t.x,-t.z))

export const terrain: Terrain = {
  trees,treesNear:treeIndex(trees),
  sample(x,z) {
    const s=-z, d=Math.hypot(x,s-length)
    if(Math.abs(x)>42 || s < -15 || s>length+30) return {height:0,surface:'out'}
    if(d<14) return {height:0,surface:d<13?'green':'fringe'}
    if(Math.abs(x)<5 && Math.abs(s)<5) return {height:0,surface:'tee'}
    if(pond(x,s)) return {height:0,surface:'water',penaltyArea:'red'}
    const bunker=bunkers.findIndex(([a,b,w,h])=>((x-a)/w)**2+((s-b)/h)**2<1)
    if(bunker>=0) return {height:0,surface:'sand',bunkerId:String(bunker),lie:bunker===3?'wetSand':'drySand'}
    const edge=Math.abs(x-center(s))-width(s)
    if(s>14 && s<length && edge<0) return {height:0,surface:'fairway'}
    if(path(x,s)) return {height:0,surface:'rough',lie:'cartPath'}
    const lie=s>14 && s<length && edge<2?'firstCut':x < -35?'pineStraw'
      :Math.abs(x)>32?'deepRough':'rough'
    return {height:0,surface:'rough',lie,exposure:.49+.43*Math.sin(x*1.7+z*2.3)}
  }
}
export const course: Course = {
  id: 'pine-valley', name: 'Pine Valley',
  holes: [{id:'pine-1', number:1, par:4, length, tee:{x:0,z:0}, pin:{x:0,z:-length}, terrain}]
}

export const golfer: Golfer = {
  id:'local', name:'Junior', attributes:{power:75,accuracy:75,shortGame:75,putting:75},
  clubs: advancedBag()
}
