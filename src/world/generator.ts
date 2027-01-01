import { greenContours } from '../gameplay/greenContours.ts'
import { roughGround } from '../physics/surfaces.ts'
import type { Course, Hole, Point, Terrain, Weather, TreeCollider, Ground } from '../shared/index.ts'
import { YARD, distance } from '../shared/units.ts'
import { treeIndex } from '../physics/trees.ts'
import { routings,type Routing,type Theme,type Plan } from './routings.ts'

const {abs,min,max,hypot,sin,cos}=Math
const half=56,start=-32,cols=225,stride=7
const index=(x:number,s:number)=>((s-start)*2*cols+(x+half)*2)*stride
const smooth=(x:number)=>{
  const a=max(0,min(1,x))
  return a*a*(3-2*a)
}
export const tees=['Championship','Club','Forward']
export const pins=['Front','Middle','Back']
export interface Stand extends TreeCollider {kind:number;scale:number}
export interface Layout {
  theme:Theme|'brook'; seed:number; length:number; end:number; waterLevel:number
  vertex:(index:number,k:number)=>number
  fields:(x:number,s:number)=>(k:number)=>number
  center:(s:number)=>number;pathX:(s:number)=>number
  boxes:Point[]; trees?:Stand[]
  crossings:{x:number;from:number;to:number;halfWidth:number;height:(s:number)=>number}[]
}
export interface DesignedHole extends Hole {
  title:string; pins:Point[]; boxes:Point[]; plan:Plan
  layout:()=>Layout
}
export interface ClubCourse extends Course{
  holes:DesignedHole[]; yards:number; par:number; rating:number;slope:number;weather:Weather
}
export function random(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// One active grid, regardless of the number of scorecards. A retained Hole can
// always rebuild its exact samples after another match replaces this cache.
let current:{spec:Plan;layout:Layout;terrain:Terrain}|undefined
function build(theme:Theme,plan:Plan,boxes:Point[],seed:number,hole:number){
  const [,par,yards,bend,corner,rise,width,hazard,shape,...traps]=plan
  const length=yards*YARD,turn=corner*YARD,end=Math.ceil((length+58)/32)*32
  const links=theme==='atlantic',alpine=theme==='ridge',florida=theme==='palm'
  const center=(s:number)=>bend*smooth(s<turn?s/turn:(length-s)/(length-turn))+
    2.3*sin(s*.04+shape)*sin(Math.PI*s/length)
  const pathX=(s:number)=>(bend>0?-1:1)*(38+3*sin(s*.04+seed))
  const fw=(s:number)=>width*.5+1.65*cos(s*.064+shape)+1.3*sin(s*.113)
  const [w,d,angle]=[[12,14,0],[10,16,.44],[15,11,-.26],[11,15,-.58],[14,12,.49],[12,13,-.13]][shape]
  const c=cos(angle),a=sin(angle)
  const green=(x:number,s:number)=>{
    const dz=s-length,u=(c*x+a*dz)/w,v=(c*dz-a*x)/d
    return 12*(hypot(u,v)-1)+.84*sin(3*u+shape)*cos(4*v)+.39*sin(6*v+u)
  }
  const bunkers=traps.map(n=>{
    const s=abs(n)*YARD
    return [center(s)+Math.sign(n)*(fw(s)-1.5),s,links?3.1:5.5,links?4:8]
  })
  const side=shape%2?-1:1
  const contours=greenContours(100+theme.charCodeAt(0),hole,alpine?1.15:links?1.05:florida?.55:.76,side)
  bunkers.push([side*(w+1.8),length-7,links?3.2:4.9,links?3.4:6.3])
  if(shape!==0)bunkers.push([-side*(w+1),length+(shape===4?-9:5),links?2.6:4.6,links?3.2:6])
  if(shape===5)bunkers.push([3,length-17,4.4,3])
  const across=hazard==='cross',island=hazard==='island',inlet=hazard==='inlet'
  const mid=island?length:inlet?length-39:across?length*(par===5?.72:.56):length*(par===3?.73:.62)
  const waterLevel=rise*max(0,mid/length)-(florida?1.15:2.6)
  const lakeX=across||island?0:inlet?side*14:center(mid)+(hazard==='left'?-1:1)*(fw(mid)+10)
  const lakeW=across?49:island?43:inlet?28:florida?23:19
  const lakeD=across?14:island?44:inlet?22:par===3?27:52
  const relief=alpine?3.7:links?1.85:florida?.47:1.43
  const grade=(s:number)=>rise*min(1,max(0,s/length))
  const base=(s:number)=>grade(s)+relief*(sin(s*.042+shape)+.37*cos(s*.093+seed))
  // Ease the approach to every tee into a descending shelf. No ridge
  // immediately ahead of the player should hide the entire landing lane.
  const lift=alpine?4.9:links?3.6:island?3.2:florida?1.7:2.6
  const shelf=(s:number)=>grade(s)+lift*(1-s/(-boxes[2].z+20))
  const pads=boxes.map(({x,z})=>[x,-z,shelf(-z)+.45])
  function node(x:number,s:number,data:Float32Array,i:number){
    const g=green(x,s),centerX=center(s),edge=abs(x-centerX)-fw(s)
    const fair=max(edge,-boxes[2].z+7-s,s-length+4)
    const path=abs(x-pathX(s))-1.2
    let lake=60
    if(hazard!=='dry'){
      const u=(x-lakeX)/lakeW,v=(s-mid)/lakeD
      lake=min(60,(hypot(u,v)-1)*min(lakeW,lakeD)+1.5*sin(.18*x+.07*s+seed)+.8*cos(s*.29))
      lake=max(lake, (island?6:4)-g,-boxes[2].z+8-s)
    }
    let sand=30
    for(const [bx,bs,bw,bd] of bunkers){
      if(abs(s-bs)>bd+10)continue
      const r=hypot((x-bx)/bw,(s-bs)/bd)
      sand=min(sand,bw*(r-1)+.63*cos(x*.73+s*.59)+.32*sin(s*1.4-x))
    }
    sand=max(sand,1.65-g,1.6-lake,-boxes[2].z+6-s)
    const bank=smooth((edge+2)/24)
    let y=base(s)+relief*(.23*sin(x*.154+s*.051)+.15*cos(.23*x-.079*s))
    y+=(shelf(s)-y)*(1-smooth((s+boxes[2].z+4)/34))*(1-smooth((abs(x)-7)/16))
    y+=bank*(alpine?9:links?3.2:florida?.35:2.6)*(1+.49*sin(x*.21+s*.114)+.31*cos(x*.29-s*.09))
    if(g<15)y+=(rise+contours(x,s-length)-y)*smooth((15-g)/13)
    // Keep the water bank and bunker lip outside the putting surface.
    if(g>1){
      const edgeBlend=smooth((g-1)/2)
      if(lake<10)y+=(waterLevel-y)*smooth((10-lake)/10)*edgeBlend
      y+=edgeBlend*(.23*Math.exp(-((sand-.32)**2)/.43)-(links?1.27:.78)*smooth((.2-sand)/(links?1.75:2.5)))
    }
    let tee=60
    for(const [tx,ts,h] of pads){
      const e=max(abs(x-tx)-4.35,abs(s-ts)-3.6)
      tee=min(tee,e)
      y+=(h-y)*smooth((5-e)/5)
    }
    data[i]=y;data[i+1]=tee;data[i+2]=fair;data[i+3]=sand
    data[i+4]=g;data[i+5]=lake;data[i+6]=path
  }
  const data=new Float32Array(cols*((end-start)*2+1)*stride)
  const rows=new Uint8Array((end-start)*2+1)
  function row(j:number){
    if(rows[j])return
    for(let x=-half;x<=half;x+=.5)node(x,start+j*.5,data,index(x,start+j*.5))
    rows[j]=1
  }
  function vertex(i:number,k:number){
    row(Math.floor(i/(cols*stride)))
    return data[i+k]
  }
  // The same two triangles as land.ts, with no bilinear approximation.
  function fields(x:number,s:number){
    const u=(max(-half,min(half,x))+half)*2,v=(max(start,min(end,s))-start)*2
    const i=min(cols-2,Math.floor(u)),j=min(rows.length-2,Math.floor(v))
    row(j);row(j+1)
    const p=u-i,q=v-j,A=(j*cols+i)*stride,B=A+stride,C=A+cols*stride,D=C+stride
    return (k:number)=>p+q<=1?data[A+k]*(1-p-q)+data[B+k]*p+data[C+k]*q:
      data[D+k]*(p+q-1)+data[B+k]*(1-q)+data[C+k]*(1-p)
  }
  function sample(x:number,z:number):Ground{
    const s=-z,f=fields(x,s),height=f(0)
    if(abs(x)>50||s< -16||s>length+32)return {height,surface:'out'}
    if(f(1)<0)return {height,surface:'tee'}
    if(f(5)<0)return {height,surface:'water',penaltyArea:across?'yellow':'red'}
    if(f(3)<0)return {height,surface:'sand',lie:'drySand'}
    if(f(4)<0)return {height,surface:'green'}
    if(f(4)<1.15)return {height,surface:'fringe'}
    if(f(6)<0)return {height,surface:'rough',lie:'cartPath'}
    if(f(2)<0)return {height,surface:'fairway'}
    return roughGround(height,x,z,f(2),1.8,6)
  }
  const trees:Stand[]=[],rng=random(seed)
  if(!links)for(let s=-15;s<length+44;s+=florida?5:2.1)for(const sign of [-1,1]){
    const x=sign*(23+rng()*31),z=-s
    if(abs(x-center(s))<fw(s)+6||abs(x-pathX(s))<3||s< -boxes[2].z+6&&abs(x)<30)continue
    const f=fields(x,s)
    if(f(5)<3||f(3)<2||f(4)<7)continue
    const scale=.79+rng()*.59,kind=florida?3:alpine?2:rng()<.24?2:rng()<.5?1:0
    trees.push({x,z,kind,scale,baseY:f(0),height:(kind===3?9:12)*scale,
      trunkRadius:.22*scale,crownRadius:(kind===2?2.45:3.7)*scale,crownBase:(kind===3?6:3.1)*scale})
  }
  const terrain:Terrain={sample,trees,treesNear:treeIndex(trees)}
  const layout:Layout={theme,seed,length,end,waterLevel,fields,vertex,pathX,center,boxes,trees,crossings:[]}
  return {spec:plan,terrain,layout}
}

export function generateCourse(route:Routing,tee=0,pin=1):ClubCourse{
  if(route.holes.length!==18||!tees[tee]||!pins[pin])throw Error('Invalid course setup')
  const holes=route.holes.map((plan,i)=>{
    const [title,par,yards,,,,,,shape]=plan
    const l=yards*YARD,seed=7919*(i+1)+route.id.charCodeAt(0)
    const boxes=[{x:0,z:0},{x:2,z:-Math.round(l*.084)},{x:-2,z:-Math.round(l*.184)}]
    const side=shape%2===0?1:-1
    const cups=[{x:side*3,z:-l+5},{x:0,z:-l},{x:-side*3.5,z:-l-5}]
    function load(){
      if(current?.spec!==plan)current=build(route.id,plan,boxes,seed,i+1)
      return current
    }
    const terrain:Terrain={
      sample:(x,z)=>load().terrain.sample(x,z),
      get trees(){return load().terrain.trees},
      treesNear:(x,z,r)=>load().terrain.treesNear!(x,z,r)
    }
    return {number:i+1,title,id:route.id+'-'+(i+1),par,length:distance(boxes[tee],cups[1]),
      tee:boxes[tee],pin:cups[pin],pins:cups,boxes,plan,terrain,layout:()=>load().layout}
  })
  return {id:route.id+'-'+tee+'-'+pin,name:route.name,holes,
    yards:holes.reduce((n,h)=>n+Math.round(h.length/YARD),0),par:holes.reduce((n,h)=>n+h.par,0),
    rating:+(route.rating-[0,2.5,5.6][tee]).toFixed(1),slope:route.slope-[0,6,13][tee],
    weather:{wind:{x:route.wind[0],z:route.wind[1]},temperatureC:route.id==='palm'?28:17,altitude:route.id==='ridge'?1540:0}}
}
export const courses=routings.map(r=>generateCourse(r))
export function releaseLayout(){current=undefined}
export function layoutFor(hole:Hole){
  return (hole as Partial<DesignedHole>).layout?.()
}
