import { TourTerrain, playable, tourCourse } from '../gameplay/courseTerrain.ts'
import { spine, stream, type Club, type Design } from '../gameplay/venues.ts'
import { treeIndex } from '../physics/trees.ts'
import type { Hole, TreeCollider } from '../shared/index.ts'

// Place a second, uneven canopy in small stands beyond the playing corridor.
// The same trees are visible from the tee, in the book and to ball physics.
export class ScenicTerrain extends TourTerrain {
  private planting?:{trees:TreeCollider[];near:ReturnType<typeof treeIndex>}
  protected plant(trees:TreeCollider[]){
    const h=this.design,region=h.club.region,r=stream(h.seed+6193)
    // Keep open links free of woodland. Low groups break the distant
    // horizon on the heath and along the outer banks of the dunes.
    const scrub=region==='meadow'||region==='links'&&h.form==='dunes'
    if(!h.canopy&&!scrub)return
    const density={links:2,meadow:3,marsh:6,desert:4,islands:5,park:8,forest:12,boreal:11,alpine:10}[region]
    const height={links:6,meadow:8,marsh:11,desert:5,islands:12,park:16,forest:22,boreal:21,alpine:19}[region]
    if(scrub){
      for(let i=0;i<7;i++){
        const side=i%2?-1:1
        if(h.shore&&side===h.side)continue
        const station=i<3?h.run+43+r()*12:h.run*(.22+.72*r())
        const center=i<3?h.pin.x+side*(16+r()*39):spine(h,station/h.run)+side*(54+r()*20)
        for(let j=0;j<9;j++){
          const x=center+r()*11-5,s=station+r()*6-3
          if(s<h.run+40&&(Math.abs(x-spine(h,s/h.run))<48||Math.abs(x-h.pin.x*s/h.run)<32))continue
          const ground=this.sample(x,-s)
          if(ground.surface!=='rough'&&ground.surface!=='out')continue
          const size=1.5+r()*2.4
          trees.push({x,z:-s,baseY:ground.height,height:size,trunkRadius:size*.024,
            crownRadius:size*.28,crownBase:size*.29})
        }
      }
    }
    const count=Math.round(density*Math.min(1,h.canopy)*(h.run/390+.35))
    for(let i=0;i<count;i++){
      const side=i%2?-1:1
      const station=r()*h.run
      if(h.shore&&side===h.side)continue
      const center=spine(h,station/h.run)+side*(65+r()*38)
      const n=4+Math.floor(r()*7)
      for(let j=0;j<n;j++){
        const x=center+(r()-.5)*20,s=station+(r()-.5)*32
        if(Math.abs(x)>124||Math.abs(x-spine(h,s/h.run))<55||Math.abs(x-h.pin.x*s/h.run)<38)continue
        const ground=this.sample(x,-s)
        if(ground.surface!=='rough')continue
        const size=height*(.36+r()*.8)
        trees.push({x,z:-s,baseY:ground.height,height:size,trunkRadius:size*.025,
          crownRadius:size*(region==='desert'?.16:.26),crownBase:size*.32})
      }
    }
  }
  private grove(){
    if(!this.planting){
      const trees=super.trees.slice()
      this.plant(trees)
      this.planting={trees,near:treeIndex(trees)}
    }
    return this.planting
  }
  override get trees(){return this.grove().trees}
  override treesNear(x:number,z:number){return this.grove().near(x,z)}
  override release(){this.planting=undefined;super.release()}
}

function withScenery(hole:Hole):Hole {
  if(!(hole.terrain instanceof TourTerrain))return hole
  return {...hole,terrain:new ScenicTerrain(hole.terrain.design)}
}
export function scenicHole(h:Design,round:number){
  return withScenery(playable(h,round))
}
export function scenicCourse(club:Club){
  const course=tourCourse(club)
  return {...course,holes:course.holes.map(withScenery)}
}
