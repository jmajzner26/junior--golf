import type { Hole } from '../shared/index.ts'
import { TourTerrain } from '../gameplay/courseTerrain.ts'
import { spine, stream, type Region } from '../gameplay/venues.ts'
import { center as brookCenter } from '../world/course.ts'
import { layoutFor } from '../world/generator.ts'

// Tile indices in the planting atlas. A drift uses one dominant flower colour.
export const plant={rose:0,coral:1,pearl:2,evergreen:3,fescue:4,daisy:5,lupine:6,gold:7} as const
const {rose,coral,pearl,evergreen,fescue,daisy,lupine,gold}=plant
const palettes={
  park:    {shrubs:[rose,pearl,coral],flowers:[daisy,lupine],grass:0x8eb954},
  forest:  {shrubs:[pearl,rose,evergreen],flowers:[lupine,daisy],grass:0x99c67e},
  boreal:  {shrubs:[evergreen,pearl],flowers:[lupine,daisy],grass:0x9db563},
  alpine:  {shrubs:[evergreen],flowers:[lupine,lupine,daisy,gold],grass:0x91b879},
  islands: {shrubs:[coral,pearl,rose],flowers:[gold,daisy],grass:0x88b94f},
  marsh:   {shrubs:[rose,pearl,evergreen],flowers:[lupine,gold],grass:0xdac672},
  meadow:  {shrubs:[],flowers:[gold,daisy,lupine],grass:0xf5cd79},
  links:   {shrubs:[],flowers:[lupine,daisy],grass:0xe8c389},
  desert:  {shrubs:[],flowers:[gold],grass:0xe7ae67}
} satisfies Record<Region,{shrubs:number[],flowers:number[],grass:number}>

export interface Planting {
  x:number; z:number; y:number; width:number; height:number; rotation:number
  tile:number; tint:number; light:number
}

export function plantingPlan(hole:Hole) {
  const {terrain,tee,pin}=hole
  const layout=layoutFor(hole)
  const tour=terrain instanceof TourTerrain?terrain:undefined
  const plants:Planting[]=[]
  if(tour?.range)return plants
  const design=tour?.design
  const region:Region=design?.club.region??({hudson:'park',atlantic:'links',palm:'islands',ridge:'alpine',brook:'park'} as const)[layout?.theme??'brook']
  const garden=design?.club.name==='Augusta National'
  const palette=palettes[garden?'park':region]
  const dry=region==='desert',open=!palette.shrubs.length
  const r=stream((design?.seed??layout?.seed??917)+17081)
  const pick=(items:number[])=>items[Math.floor(r()*items.length)]
  const length=design?.run??layout?.length??-pin.z
  const center=design?(s:number)=>spine(design,s/length):layout?.center??brookCenter
  const rough=(x:number,z:number)=>{
    const g=terrain.sample(x,z)
    return g.surface==='rough'&&(g.lie==='rough'||g.lie==='deepRough')?g:undefined
  }

  // Only decorate unmown ground. Check the edges of larger shrubs too, so
  // a bunker lip, bridge, alternate tee or collar never becomes a flower bed.
  function place(x:number,s:number,width:number,height:number,tile:number){
    const z=-s
    const shrub=tile<fescue
    const flank=Math.abs(x-tee.x)
    if(s+tee.z<26){
      if(flank<(shrub?5.8:3.9)+width*.4)return
      if(!shrub)height*=.48+.52*Math.min(1,(flank-3.9)/5)
    }
    const g=rough(x,z)
    if(!g)return
    if(shrub){
      const d=width*.46
      for(const [a,b] of [[x-d,z],[x+d,z],[x,z-d],[x,z+d]]){
        const edge=rough(a,b)
        if(!edge||Math.abs(edge.height-g.height)>height*.46)return
      }
    }
    plants.push({x,y:g.height,z,width,height,rotation:r()*Math.PI*2,tile,
      tint:tile===fescue?palette.grass:0xffffff,light:.82+r()*.36})
  }

  // Overlapping lobes, with tall shrubs on the back edge and lower flowering
  // perennials and seed heads along the inside of each curved planting bed.
  function drift(x:number,s:number,side:number,size:number,bank:boolean,angle=0){
    const colour=pick(palette.flowers)
    const shrub=bank&&!open?pick(palette.shrubs):evergreen
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const wave=r()*6.28
    const lobes=Math.ceil(size/2.2)
    for(let j=0;j<lobes;j++){
      const t=(j+.5)/lobes-.5
      const bend=side*(Math.sin(wave+5*t)*1.55+r()*.8)
      const cx=x+cos*bend+sin*t*size,cs=s+cos*t*size-sin*bend
      const scale=(.87+.37*r())*(1-t*t*1.5)
      if(bank&&!open){
        const tile=r()<.24?evergreen:shrub
        for(let k=0;k<4;k++){
          const w=(1.55+r()*1.18)*scale
          const offset=side*(r()*2.2-.4)
          place(cx+offset*cos+r()-.5,cs-offset*sin+r()*2-1,w,w*(.45+r()*.22),tile)
        }
      }
      const flower=r()<(dry?.24:region==='links'?.3:.68)
      const density=dry?5:bank?16:9
      for(let k=0;k<density;k++){
        const u=side*(r()*4-(bank&&!open?3.4:2))
        const v=(r()-.5)*3.7
        const h=scale*(.22+r()*.53)*(region==='meadow'||region==='links'?1.32:1)
        const tile=flower&&k%3===0?colour:fescue
        place(cx+u*cos+v*sin,cs+v*cos-u*sin,h*(1.1+r()*.6),h,tile)
      }
    }
  }
  for(const side of [-1,1]){
    const lead=7+r()*4
    const reach=10+r()*9
    drift(tee.x+side*(6.4+r()*1.6),-tee.z+lead,side,reach,true,side*.24)
    drift(tee.x+side*(11+r()*3),-tee.z+lead+reach*.64,side,reach+5,true,side*.38)
    for(let s=-tee.z+27;s<length-24;s+=17+r()*23){
      const margin=design?.width??16
      drift(center(s)+side*(margin+5+r()*11),s,side,11+r()*18,r()<(garden?.92:.46))
    }
    // Leave the approach open. Different planting arcs frame each green.
    drift(pin.x+side*(20+r()*6),length-4+r()*8,side,17+r()*14,true)
    drift(pin.x+side*(8+r()*6),length+20+r()*6,side,16+r()*9,true,Math.PI/2)
    if(garden)drift(pin.x+side*17,length+18,side,24,true,-side*.83)
  }
  return plants
}
