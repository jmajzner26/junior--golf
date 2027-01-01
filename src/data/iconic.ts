import { iconicCards, type IconicCard } from './iconicCards.ts'
import { ScenicTerrain } from './scenery.ts'
import type { Hazard } from '../gameplay/courseTerrain.ts'
import { spine, stream, type Club, type Design } from '../gameplay/venues.ts'
import { YARD } from '../shared/units.ts'
import type { Course, TreeCollider } from '../shared/index.ts'

interface Feature {
  name?:string
  form?:Design['form']
  side?:number
  kind?:number
  canopy?:number
  width?:number
  green?:[number,number,number]
  approach?:string
  // Distances to hazard centers are measured from the tee in metres,
  // or back from the flag for negative values. X follows the fairway spine.
  pools?:Ellipse[]
  traps?:Ellipse[]
  clearSand?:boolean
}
type Ellipse=[station:number,offset:number,width:number,depth:number,angle?:number]

const coast=(side:number,name?:string):Feature=>({form:'coast',side,name,canopy:0})
const redan:Feature={name:'Redan',kind:11,green:[11,19,.83],approach:'runoff'}
const biarritz:Feature={name:'Biarritz',kind:29,green:[10,26,0],approach:'open'}
const punch:Feature={name:'Punchbowl',kind:4,form:'basin'}
const pews=(side:number):Ellipse[]=>Array.from({length:12},(_,i)=>[176+i*8.5,side*(24+Math.sin(i*.27)*3),11,3.3,side*.12])

// One-based world rank and hole numbers follow the published cards.
const features:Record<number,Record<number,Feature>>={
  1:{
    2:{form:'summit',approach:'false front'},5:{pools:[[48,0,45,19]],form:'ravine'},
    6:{form:'waste',kind:18},7:{name:'Hell’s Half Acre',traps:[[248,0,66,35,.14]]},
    8:{green:[9,10,0]},10:{name:'Devil’s bunker',green:[10,11,.1],traps:[[-15,-2,5,4]]},
    14:{pools:[[-62,0,64,41]]},18:{pools:[[-86,0,55,28,.18]]}
  },
  2:{
    5:{form:'dunes',canopy:.2},6:{form:'dunes',canopy:.18},7:{form:'waste',canopy:.04},
    8:{form:'dunes',canopy:.08},9:{form:'dunes',canopy:.08},13:{form:'dunes',canopy:.15},
    14:{form:'dunes',canopy:.25},
    15:{...coast(-1,'Pacific inlet'),pools:[[65,-12,46,34,.3]]},
    16:{...coast(-1,'Across the Pacific'),pools:[[100,-12,89,84]],green:[14,16,-.4]},
    17:{...coast(-1,'Ocean carry'),pools:[[103,-25,70,68,-.12]],canopy:.22},18:{width:13}
  },
  3:{
    1:{name:'Burn',width:45,pools:[[-28,0,71,3.5,.08]],clearSand:true},
    5:{name:'Hole O’Cross',green:[22,19,.2]},7:{name:'High Out',traps:[[-65,0,14,6]]},
    8:{name:'Short',green:[21,16,.3]},11:{name:'Eden',green:[21,14,-.22]},
    12:{name:'Heathery In',traps:[[210,-4,3,4],[216,3,3,3],[221,9,3,4]]},
    14:{name:'Long',traps:[[-106,5,14,10,-.4]]},
    17:{name:'Road Hole',width:17,green:[8,20,-.9],clearSand:true,traps:[[-12,-6,5,5]]},
    18:{name:'Tom Morris',width:44,pools:[[53,0,78,3.6,-.14]],clearSand:true,approach:'false front'}
  },
  4:{1:coast(1),2:{form:'ridge'},3:coast(1),4:{form:'shelf'},9:{name:'Slieve Donard',form:'summit'},11:{form:'summit'},18:{kind:9}},
  // Shinnecock. Bunker groups and approach widths are estimates from
  // the linked hole guide, with the green complexes fixed relative to the cup.
  5:{
    1:{width:16,traps:[[249,-16,7,10],[260,17,7,13]]},
    2:{green:[13,16,-.24],clearSand:true,traps:[[-6,-18,5,10],[-4,17,6,7]]},
    3:{form:'shelf'},4:{kind:22},5:{form:'basin',width:21},
    6:{pools:[[-77,17,29,12,.45]]},
    7:{...redan,name:'Redan · Plateau',clearSand:true,side:-1,
      traps:[[-24,12,6,6],[-16,18,5,9,.4],[-3,-17,7,6,.55],[-1,-21,6,9,.6]]},
    8:{width:22},9:{form:'summit'},10:{form:'basin'},
    11:{kind:22,green:[9,11,.36],clearSand:true,traps:[[-14,-8,6,5],[-5,-14,4,7],[-13,10,6,5],[-2,15,5,9]]},
    12:{width:14,green:[16,19,-.25],clearSand:true,traps:[[228,-19,8,10],[249,17,6,11]]},
    13:{width:14,traps:[[-8,-17,6,9],[-6,17,6,8]]},
    14:{form:'shelf',side:-1},
    15:{clearSand:true,traps:[[-17,-14,6,6],[-10,-19,5,5],[-1,-18,5,6],[-18,10,5,5],[-12,18,7,5],[-2,20,6,7]]},
    16:{green:[9,18,-.14],traps:[[249,-19,7,12],[264,-16,5,7],[318,17,9,15],[-12,-14,5,10],[-6,14,6,8]]},
    17:{clearSand:true,traps:[[-9,-16,7,10],[-6,17,6,11]]},18:{approach:'false front'}
  },
  6:{2:{name:'Sahara',traps:[[164,0,44,14]]},3:{name:'Alps',form:'ridge'},4:redan,6:{name:'Short',kind:31},7:{name:'St Andrews'},8:{name:'Bottle',kind:20},13:{name:'Eden'},16:{...punch,name:'Punch Bowl'},17:{name:'Peconic',form:'shelf'},18:coast(1,'Home')},
  7:{4:{form:'waste'},5:{form:'shelf',kind:31},6:{name:'Sandbelt corner',form:'waste',traps:[[197,15,15,30,.2]]},10:{approach:'sand apron'},12:{approach:'cross bunker'},17:{traps:[[189,-20,7,13],[215,-17,7,14]]}},
  8:{
    1:{name:'Tea Olive',traps:[[279,19,8,14],[-11,-14,6,10]]},
    2:{name:'Pink Dogwood',traps:[[248,24,6,12],[-14,15,9,12],[-18,-15,6,12]]},
    3:{name:'Flowering Peach',traps:[[205,-21,5,6],[214,-16,5,5],[220,-24,5,6],[227,-13,5,6],[-9,-13,6,9]]},
    4:{name:'Flowering Crab Apple',traps:[[-17,10,8,9],[-9,-17,5,9]]},
    5:{name:'Magnolia',traps:[[263,-17,7,13],[278,-24,7,12],[-3,17,6,8]]},
    6:{name:'Juniper',traps:[[-13,-12,8,10]]},
    7:{name:'Pampas',width:13,traps:[[-17,-9,6,5],[-15,2,4,5],[-16,13,6,5],[-1,16,5,8],[-2,-16,5,9]]},
    8:{name:'Yellow Jasmine',traps:[[244,18,9,18]]},9:{name:'Carolina Cherry',traps:[[-7,-15,5,7],[-16,-9,5,6]],approach:'false front'},
    10:{name:'Camellia',form:'basin',traps:[[-72,3,21,8,-.4],[-8,16,6,10]]},
    11:{name:'White Dogwood',pools:[[-21,-32,21,36,.07]],traps:[[-3,16,5,8]]},
    12:{name:'Golden Bell',green:[17,7,-.24],pools:[[-26,0,148,5,-.2]],traps:[[-11,-3,7,3],[-1,-19,5,5],[-1,19,7,3]]},
    13:{name:'Azalea',pools:[[237,-34,6,155,-.12],[-27,-4,66,5,.29]],traps:[[-2,-17,7,4],[-15,11,6,4],[-2,17,6,5]]},
    14:{name:'Chinese Fir',approach:'false front'},
    15:{name:'Firethorn',green:[18,10,.14],pools:[[-48,-9,54,28,-.05]],traps:[[-8,20,6,10]]},
    16:{name:'Redbud',pools:[[77,-15,32,64,-.14]],traps:[[-7,-16,5,9],[-18,14,6,9],[-2,17,6,9]]},
    17:{name:'Nandina',traps:[[-13,7,6,5],[-4,-16,6,9]]},
    18:{name:'Holly',width:14,traps:[[266,-18,9,12],[288,-21,10,10],[-13,-12,6,8],[-1,16,5,10]]}
  },
  9:{3:{name:'Church Pews',traps:pews(-1)},4:{name:'Church Pews',traps:pews(-1)},8:{name:'Long carry',green:[14,20,.2],traps:[[-46,-13,12,29]]},12:{kind:9},17:{traps:[[-24,1,11,9]],approach:'false front'}},
  10:{5:{traps:[[206,-18,12,15]]},7:{name:'Short four',kind:6},11:{form:'summit'},17:{green:[9,10,.15]},18:{traps:[[197,-23,21,36,.22]]}},
  11:{3:{traps:[[195,-16,5,7]]},7:{kind:22},13:{name:'Raised green',width:13,green:[9,18,.1]},17:{kind:20},18:{width:15}},
  12:{7:{form:'ridge'},8:{form:'summit'},9:coast(-1,'Craigliath'),10:coast(-1,'Fuaran'),14:{name:'Foxy',clearSand:true,form:'shelf',approach:'runoff'},17:{name:'Valley',form:'basin'}},
  13:{2:{width:13},4:{pools:[[-37,0,53,4,-.31]]},5:{pools:[[-47,-22,4,58,.13]]},9:{pools:[[-37,0,49,16]]},11:{name:'Cobbs Creek',pools:[[-32,0,63,4,.31],[-12,20,4,29]]},16:{name:'Quarry',form:'ravine',traps:[[-83,2,40,23,.24]]},17:{form:'ravine'},18:{form:'ravine'}},
  14:{5:coast(-1,'White Rocks'),7:{name:'Curran Point',traps:[[201,17,13,23]]},10:{name:'Himalayas',form:'ridge'},16:{name:'Calamity Corner',form:'shelf',side:-1,clearSand:true},17:{name:'Purgatory',form:'summit'}},
  15:{4:coast(1),5:coast(1),6:coast(1),7:{...coast(1,'Down to the Pacific'),green:[10,10,0],kind:12},
    8:{...coast(1,'Cliff approach'),pools:[[-108,29,64,55,-.32]]},9:coast(1),10:coast(1),14:{approach:'false front',kind:22},
    17:{...coast(-1,'Hourglass'),green:[9,19,.82]},18:{...coast(-1,'Carmel Bay'),traps:[[-86,-19,7,49,.15]],canopy:.08}},
  16:{2:{...redan,...coast(1,'Redan')},4:coast(-1),5:{...biarritz,pools:[[63,0,48,32]]},8:coast(1),11:coast(-1,'Eden'),12:coast(-1),16:{...coast(1,'Short'),kind:31},18:coast(-1)},
  17:{3:biarritz,4:{kind:20},7:redan,10:{name:'Short',kind:31},12:punch,15:{green:[13,15,0],kind:22}},
  18:{4:coast(-1),5:coast(-1),8:coast(-1),9:{...coast(-1,'Bruce’s Castle'),pools:[[103,-25,91,80]]},10:coast(-1,'Dinna Fouter'),11:coast(-1,'Maidens'),16:{name:'Wee Burn',pools:[[-29,0,57,3.5,-.22]]}},
  19:{2:{form:'dunes'},7:{name:'Driveable dunes',kind:6},10:{approach:'open'},14:{form:'ridge'},17:{green:[14,10,.7]}},
  20:{4:{form:'basin'},5:{form:'shelf'},9:{kind:22},14:{width:15},17:{kind:31},18:{name:'Home green',approach:'runoff'}}
}

const defaultForms:Design['form'][]=[
  'waste','ridge','orchard','dunes','ridge','shelf','waste','orchard','ridge','dunes',
  'ridge','dunes','shelf','dunes','basin','ridge','orchard','dunes','dunes','waste'
]

function design(club:Club,profile:IconicCard,rank:number,i:number):Design {
  const number=i+1,par=Number(profile.pars[i]),yards=profile.yards[i]
  const f:Feature=features[rank][number]??{}
  const seed=club.id*41957+number*7919,r=stream(seed)
  const form=f.form??defaultForms[rank-1]
  // The links renderer adds a lighthouse on coastal short holes. Keep that
  // landmark for Turnberry only. Meadow uses a low, open horizon.
  if(form==='coast' && par===3 && rank!==18)club={...club,region:'meadow'}
  const shore=form==='coast',side=f.side??(r()<.5?-1:1)
  const turn=profile.bends[i],change=profile.rises[i]
  const width=f.width??profile.width+r()*4-2
  const crest=par===5?.38+r()*.16:.49+r()*.14
  const tee={x:0,z:0},run=yards*YARD,pin={x:0,z:-run}
  // Rotate each local frame to the flag. The landing area of a right
  // dogleg sits left of that direct line, and vice versa.
  const bend=-turn
  const path=Array.from({length:7},(_,j)=>{
    const u=j/6
    if(!j||j===6)return 0
    const arc=Math.sin(Math.PI*.5*(u<crest?u/crest:(1-u)/(1-crest)))
    return arc*(1+(r()-.5)*.14)+(par===5?.19:0)*Math.sin(u*Math.PI*2)
  })
  const [greenWidth,greenDepth,tilt]=f.green??[rank===15?9:11+r()*3,12+r()*5,r()-.5]
  const teeHeight=(rank===8&&number===12?5:2)+Math.max(0,-change)*.52
  const water=shore||!!f.pools
  const approach=f.approach??(rank===20?'runoff':rank===3||rank===11?'pot bunkers':'open')
  const canopy=rank===2&&number<=4?1.1:rank===2&&number>=10&&number<=12?.92:profile.canopy
  const kind=f.kind??(par===3?11:Math.abs(turn)>20?1:0)
  const feature=f.name??(par===3?change<=-5?'Downhill approach':change>=4?'Elevated green':'One-shot hole':
    Math.abs(turn)<10?'Straightaway':turn>0?'Dogleg right':'Dogleg left')
  return {club,kind,feature,seed,number,par,yards,run,tee,pin,width,bend,crest,form,shore,side,path,
    water,teeHeight,approach,greenShape:rank===17?3:rank===15&&number===17?1:Math.floor(r()*6),
    phase:r()*Math.PI*2,phase2:r()*Math.PI*2,landing:crest,flow:r()*2-1,
    startCut:par===3?.57:.09+r()*.075,
    canopy:(f.canopy??canopy)*(club.region==='links'?15:1),
    rise:teeHeight+change,tilt,greenWidth,greenDepth,long:yards>385,
    difficulty:(yards-(par===3?165:par===4?370:490))/300+(water?.08:0)+(18-width)*.012}
}

function makeVenue(card:IconicCard,rank:number){
  const club:Club={id:1000+rank,name:card.name,city:card.city,region:card.region,grass:card.grass}
  return {rank,card,holes:card.yards.map((_,index)=>design(club,card,rank,index))}
}
export const iconicVenues=iconicCards.map((card,i)=>makeVenue(card,i+1))
export type IconicVenue=typeof iconicVenues[number]
export const shinnecockOpen=makeVenue({
  ...iconicVenues[4].card,tee:'2026 U.S. Open',
  yards:[394,252,501,476,592,495,187,440,482,415,157,469,371,520,409,614,176,490],
  scorecard:'https://pgatourmedia.pgatourhq.com/static-assets/page/files/tours/2026/pgatour/usopen/maintainShotlinkReports/U.S.%20Open%20Fact%20Sheet.pdf#page=1'
},5)

// Add tree groups in the same spatial index used for ball collisions.
// Locations are relative to the hole, with the rendering engine supplying
// the nearest available regional tree models.
class PlantedTerrain extends ScenicTerrain {
  protected override plant(trees:TreeCollider[]){
    super.plant(trees)
    const h=this.design,r=stream(h.seed+321)
    const add=(x:number,s:number,height:number,radius:number)=>{
      const ground=this.sample(x,-s)
      if(ground.surface==='water'||ground.surface==='sand')return
      trees.push({x,z:-s,baseY:ground.height,height,trunkRadius:.36,crownRadius:radius,crownBase:height*.36})
    }
    if(h.club.name==='Pebble Beach Golf Links'&&h.number===18){
      // The restored pair of fairway cypresses are 30 yards apart.
      for(const [yards,offset] of [[250,2],[280,7]]){
        const s=yards*YARD
        add(spine(h,s/h.run)+offset,s,12,4.8)
      }
    }else{
      for(let i=0;i<52;i++){
        const x=r()*132-66
        add(x,h.run+31+r()*25,16+r()*11,4+r()*2)
      }
    }
  }
}

// Build the same terrain for the course book, renderer, shot forecast
// and collision system. Finish positioning hazards before sampling vertices.
export function iconicTerrain(h:Design){
  const rank=h.club.id-1000,f=features[rank][h.number]
  const planted=rank===1||rank===8||rank===20||(rank===15&&h.number===18)
  const field=planted?new PlantedTerrain(h):new ScenicTerrain(h)
  const place=([at,offset,w,d,angle=0]:Ellipse):Hazard=>{
    const s=at<0?h.run+at:at
    return {x:spine(h,s/h.run)+offset,s,w,d,angle,phase:h.phase}
  }
  if(rank===8||f?.clearSand)field.sand.length=0
  if(f?.traps)field.sand.push(...f.traps.map(place))
  // Keep the sea boundary on ocean holes, but replace incidental ponds.
  field.ponds.length=0
  if(f?.pools)field.ponds.push(...f.pools.map(place))
  return field
}

export function iconicCourse(venue:IconicVenue):Course{
  const id='iconic-'+venue.rank+(venue===shinnecockOpen?'-open-2026':'')
  return {id,name:venue.card.name,holes:venue.holes.map(h=>({
    id:id+'-'+h.number,number:h.number,par:h.par,tee:h.tee,pin:h.pin,
    length:h.run,terrain:iconicTerrain(h)
  }))}
}
