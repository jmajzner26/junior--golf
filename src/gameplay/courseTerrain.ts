import { greenContours } from './greenContours.ts'
import { roughGround } from '../physics/surfaces.ts'
import type { Course, Hole, Terrain, TreeCollider } from '../shared/index.ts'
import { clamp, distance, YARD } from '../shared/units.ts'
import { treeIndex } from '../physics/trees.ts'
import { clubs, courseCard, landscapes, spine, stream, type Club, type Design } from './venues.ts'

const {abs,sin,cos,hypot,min,max,floor}=Math
const mix=(a:number,b:number,f:number)=>a+(b-a)*f
function fade(a:number,b:number,x:number) {
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
export interface Hazard { x:number;s:number;w:number;d:number;angle:number;phase:number }
function shape(p:Hazard,x:number,s:number){
  const dx=x-p.x,ds=s-p.s
  const u=(dx*cos(p.angle)+ds*sin(p.angle))/p.w,v=(ds*cos(p.angle)-dx*sin(p.angle))/p.d
  return (hypot(u,v)-1+.074*sin(4*u+p.phase)*cos(5*v))*min(p.w,p.d)
}
function hazards(h:Design){
  const r=stream(h.seed+807),sand:Hazard[]=[],ponds:Hazard[]=[]
  const dir=Math.sign(h.bend),k=h.kind
  const add=(group:Hazard[],x:number,s:number,w:number,d:number,angle=0)=>
    group.push({x,s,w,d,angle,phase:r()*6})
  const flank=(u:number,side:number,w:number,d:number)=>{
    add(ponds,spine(h,u)+side*(w+h.width*.72),h.run*u,w,d,(r()-.5)*.59)
  }
  if(h.water){
    if(k===10)add(ponds,h.pin.x,h.run-12,43+r()*29,43+r()*13,h.tilt)
    else if(k===13)add(ponds,h.pin.x+dir*27,h.run-16,39,49,h.tilt*.54)
    else if(k===5||k===17){
      const u=.27+r()*.12
      add(ponds,spine(h,u),h.run*u,100,6+r()*5,dir*.21)
      if(k===17)add(ponds,spine(h,.72),h.run*.72,102,10,-dir*.17)
    }else if(k===3||k===15){
      const u=k===3?h.crest:.58
      const side=k===3?-dir:dir
      add(ponds,spine(h,u)+side*(abs(h.bend)*.87),u*h.run,
        abs(h.bend)*.68, .19*h.run,h.tilt*.36)
    }else if(!h.shore&&h.form!=='lagoon')flank(.38+r()*.28,dir,18+r()*19,min(73,h.run*.23))
    if(h.club.region==='islands'&&k!==10)flank(.82,-dir,24,40)
  }
  // Large landforms extend into the player's view from the tee. Protect the
  // center of the landing area on both the back and forward tee layouts.
  if(h.shore){
    const u=h.landing
    const edge=spine(h,u)+h.side*(h.width+7)
    const w=h.form==='coast'?76:h.form==='lake'?40:23
    add(ponds,edge+h.side*w,h.run*u,w,h.run*(h.form==='coast'?.8:.37))
  }
  if(h.form==='lagoon'&&k!==10){
    const s=min(59,h.run*.24)
    add(ponds,spine(h,s/h.run),s,64,min(25,s*.49),h.flow*.19)
  }
  if(h.form==='reeds'||h.form==='lake'){
    const x=spine(h,.22)
    add(ponds,x+h.side*(h.width+13),h.run*.22,29,h.run*.19,h.flow*.34)
  }
  if(h.form==='waste'||h.form==='dunes'){
    for(const u of [.19,.33,.66,.84]){
      const w=8+r()*15
      add(sand,spine(h,u)+h.side*(w+h.width-3),h.run*u,w,h.run*.13,h.flow*.39)
    }
  }
  if(h.form==='mesa'||h.form==='ravine'&&h.club.region==='desert'){
    const u=.2+r()*.09
    add(sand,spine(h,u),u*h.run,83,8+r()*7,h.side*.33)
  }
  if(k===18||k===23||k===33){
    const u=k===33?.34:k===23?.6:.43
    add(sand,spine(h,u)+h.side*(k===18?18:0),u*h.run,k===18?28:51,k===33?17:7,h.side*.47)
  }
  if(k===20)for(const u of [.41,.46,.56])add(sand,spine(h,u),u*h.run,4.5,5)
  if(k===19||k===21)for(let j=0;j<4;j++){
    const u=.39+j*.056
    add(sand,spine(h,u)+dir*(14+j*2),u*h.run,8,10,-dir*.52)
  }
  if(k===31)for(let j=-2;j<=2;j++){
    const a=j*.54
    add(sand,h.pin.x+sin(a)*22,h.run-cos(a)*(h.greenDepth+6),10,6,-a)
  }
  if(k===32)add(sand,spine(h,.57),h.run*.57,9,27,h.flow*.34)
  if(k===35)for(const u of [.33,.68])add(sand,spine(h,u),u*h.run,37,6,h.flow*.42)
  const pots=h.approach==='pot bunkers'
  const n=pots?6:h.approach==='open'?1:1+floor(r()*4)
  for(let i=0;i<n;i++){
    const a=(i/n)*Math.PI*2+h.phase
    add(sand,h.pin.x+cos(a)*(h.greenWidth+5),h.run+sin(a)*(h.greenDepth+5),pots?2.8:4+r()*5,pots?2.5:2.7+r()*2.6,a+1.57)
  }
  if(h.approach==='cross bunker'||h.approach==='sand apron')
    add(sand,h.pin.x+h.side*6,h.run-h.greenDepth-(h.approach==='sand apron'?3:15),
      h.approach==='sand apron'?17:23,5,h.side*.31)
  const count=k===9?10:h.par===5?5:1+floor(r()*4)
  if(h.par!==3)for(let i=0;i<count;i++){
    const u=.26+r()*.55
    add(sand,spine(h,u)+(i%2?-1:1)*(h.width-3+r()*9),h.run*u,
      3+r()*6,k===9?13+r()*16:5+r()*8,(r()-.5)*1.2)
  }
  if(k===2)add(sand,spine(h,h.landing),h.landing*h.run,8,35,0)
  if(k===6)add(sand,h.pin.x,h.run-33,18,6,h.tilt)
  return {ponds,sand}
}

// Exactly the same two triangles per square are used for drawing and collision.
// Cache individual vertices lazily so scorecards and AI rounds never build meshes.
export class TourTerrain implements Terrain {
  readonly design:Design
  readonly half=148
  readonly start=-48
  readonly end:number
  readonly cols=this.half*2+1
  readonly sand:Hazard[]
  readonly ponds:Hazard[]
  readonly level:number
  private readonly contours:ReturnType<typeof greenContours>
  private rows=new Map<number,Float32Array>()
  private timber?:ReturnType<typeof this.makeTrees>
  release(){this.rows.clear();this.timber=undefined}
  readonly range:boolean
  constructor(h:Design,range=false){
    this.range=range
    this.design=h
    const difficulty={alpine:1.12,links:1.04,desert:.93,forest:.86,boreal:.81,park:.74,meadow:.65,marsh:.57,islands:.55}
    this.contours=greenContours(h.club.id,h.number,difficulty[h.club.region])
    this.end=Math.ceil((h.run+64)/32)*32
    const {ponds,sand}=range?{ponds:[],sand:[]}:hazards(h)
    this.ponds=ponds
    this.sand=sand
    this.level=min(0,h.rise)*.55-1.6
  }
  private row(s:number){
    let row=this.rows.get(s)
    if(!row){
      row=new Float32Array(this.cols*7)
      row.fill(NaN)
      this.rows.set(s,row)
    }
    return row
  }
  private vertex(row:Float32Array,x:number,s:number) {
    const idx=(x+this.half)*7
    if(!Number.isNaN(row[idx]))return idx
    if(this.range){
      // One flat hitting area with a mown target every 50 yards.
      const center=clamp(Math.round(s/(50*YARD)),1,7)*50*YARD
      row[idx]=0;row[idx+1]=max(abs(x)-5.5,abs(s)-5)
      row[idx+2]=abs(x)-52;row[idx+3]=100
      row[idx+4]=hypot(x,s-center)-8;row[idx+5]=row[idx+6]=100
      return idx
    }
    const h=this.design,u=s/h.run,k=h.kind,phase=h.phase
    const line=spine(h,u),cross=x-line
    const tee=max(abs(x)-(5.6+1.4*cos(phase)),abs(s)-(5.8+sin(h.phase2)))
    const dx=x-h.pin.x,dz=s-h.run
    const a=dx*cos(h.tilt)+dz*sin(h.tilt),b=dz*cos(h.tilt)-dx*sin(h.tilt)
    const A=a/h.greenWidth,B=b/h.greenDepth
    const shapeId=h.greenShape
    // Kidney, hourglass, angled pear, square, two-lobed and oval greens.
    const radius=shapeId===0?hypot(A+.46*B*B*h.side,B):
      shapeId===1?hypot(A*(1.16-.49*min(1,B*B)),B*.86):
      shapeId===2?hypot(A*(1+.36*B),B):
      shapeId===3?max(abs(A),abs(B))*.67+hypot(A,B)*.33:
      shapeId===4?hypot(abs(A)-.46,B*.78)+.2:hypot(A,B)
    const green=(radius-1)*12+.72*sin(a*.33+phase)*cos(b*.41)
    const neck=k===8?5:0
    const bulge=fade(.19,0,abs(u-h.landing))
    const width=h.width+3.6*sin(12*u+phase)+2*cos(.094*s+phase)-neck+bulge*5
    let fair=abs(cross)-width
    if(k===2){
      const fork=fade(.25,.06,abs(u-h.landing))
      fair=mix(fair,abs(abs(cross)-18)-11,fork)
    }
    if(k===32){
      const lanes=fade(.37,.09,abs(u-.54))
      fair=mix(fair,abs(abs(cross)-22)-13,lanes)
    }
    if(k===24)fair-=9*fade(.62,.93,u)
    if(k===25)fair+=max(0,8-abs(s-h.run*.48))
    if(k===26)fair+=8*fade(.15,0,abs(u-.56))-4
    if(k===35)fair=max(fair,13-abs(s-h.run*.33),14-abs(s-h.run*.68))
    if(k===14)fair=max(fair,8-abs(s-h.run*.32),7-abs(s-h.run*.67))
    if(k===16)fair+=3*cos(6*Math.PI*u)
    if(h.form==='shelf')fair+=4*sin(17*u+h.phase2)*Math.sign(cross)
    const firstCut=h.par===3?h.startCut*h.run:min(h.run*h.startCut,h.run*.22)
    fair=max(fair,firstCut+4*sin(cross*.1+phase)-s,s-h.run+7)
    let sand=80,lake=100
    for(const p of this.sand)if(abs(s-p.s)<p.w+p.d+7)sand=min(sand,shape(p,x,s))
    for(const p of this.ponds)lake=min(lake,shape(p,x,s))
    if(h.shore&&h.par!==3&&![3,5,15,17].includes(k))lake=max(lake,10-abs(cross))
    if(h.form==='coast'){
      // A whole side of the hole opens to the sea, with headlands and coves.
      const bank=h.width+12+8*sin(u*12+h.phase2)+4*cos(u*21)
      lake=min(lake,bank-h.side*cross)
    }
    sand=max(sand,1.7-green,8-tee)
    lake=max(lake,(k===10?8:10)-green,14-tee)
    sand=max(sand,1.6-lake)
    const relief=landscapes[h.club.region][3]
    const waves=sin(x*.072+phase)*sin(s*.046)+.52*cos(s*.079+x*.04+phase)
    let y=clamp(u,0,1)*h.rise+relief*(waves*.22+.23*sin(u*8+phase))
    if(k===22)y-=4*fade(16,38,hypot(dx,dz))
    if(k===25)y+=3.8*(fade(.39,.56,u)-clamp(u,0,1))
    if(k===27)y+=2.1*sin(17*u)*sin(Math.PI*u)
    if(k===30)y+=6*fade(14,41,hypot(dx,dz))
    if(k===34)y+=2.5*sin(u*13)*sin(x*.054+phase)
    if(k===4)y+=4*fade(30,55,hypot(dx,dz))
    if(k===12)y+=5*fade(.55,0,u)
    if(k===14)y+=2.8*(fade(.24,.41,u)+fade(.59,.75,u)-2*clamp(u,0,1))
    if(k===6)y-=2.3*sin(Math.PI*u)
    // Side hills follow the corridor, not the edge of the mown stripe. On
    // short holes the tee has a clear sightline across the entire carry.
    const outer=h.par===3?abs(x-h.pin.x*u)-20:abs(cross)-width
    y+=fade(6,42,outer)*(.85+cos(x*.085+s*.07)*.48)*relief*.69
    const across=cross*h.side
    const fold=sin(u*Math.PI*2+h.phase2)*7
    switch(h.form){
      case 'ravine':y-=6*fade(.14,.015,abs(u-.26-.00094*x));break
      case 'shelf':y+=6*fade(-8,38,across+fold)-3*fade(-9,-33,across);break
      case 'summit':y+=7*cos(u*5+.14)*fade(1,.75,u);break
      case 'basin':y+=5*fade(12,41,abs(cross))-3*sin(Math.PI*u);break
      case 'ridge':y+=4*fade(36,0,abs(cross+fold))*sin(Math.PI*u);break
      case 'mesa':y+=8*fade(17,38,abs(cross)+fold);break
      case 'dunes':y+=fade(6,38,abs(cross))*(3.5+3*sin(s*.15+x*.12)*cos(x*.15));break
      case 'reeds':case 'lagoon':y*=.62;break
    }
    if(h.approach==='false front')y-=1.8*fade(20,1,abs(dz+h.greenDepth+10))
    if(h.approach==='runoff')y-=2.1*fade(18,0,abs(a*h.side-h.greenWidth-9))*fade(32,15,abs(b))
    const teeHeight=h.teeHeight
    if(h.par===3&&s>0&&s<h.run-19){
      const clear=mix(teeHeight,k===10||k===13?this.level+1.55:h.rise,u)-1.7*sin(u*Math.PI)
      y=mix(min(y,clear),y,fade(0,14,outer))
    }
    // Smooth the transition down from an elevated tee, keeping flat tee boxes.
    const pad=max(teeHeight*2.7,22)
    y=mix(y,teeHeight,fade(pad,1,tee))
    const greenHeight=k===10||k===13?this.level+1.55:h.rise
    const trough=k===29?-.25*fade(14,5.45,abs(b)):0
    const collar=h.approach==='false front'?11:19
    if(green<collar)y=mix(y,greenHeight+trough+this.contours(dx,dz),fade(collar,1.8,green))
    y-=fade(1.6,3.5,green)*fade(1.3,-3,sand)*(.48+(h.club.region==='links'?.8:.26))
    if(lake<14){
      const bank=this.level+max(0,lake)*.18
      y=mix(y,bank,fade(min(14,max(5,green)),0,lake))
    }
    row[idx]=y;row[idx+1]=tee;row[idx+2]=fair;row[idx+3]=sand
    row[idx+4]=green;row[idx+5]=lake;row[idx+6]=100
    return idx
  }
  vertices(s:number){
    const row=this.row(s)
    for(let x=-this.half;x<=this.half;x++)this.vertex(row,x,s)
    return row
  }
  sample(x:number,z:number):ReturnType<Terrain['sample']>{
    const s=-z
    const px=clamp(x,-this.half,this.half),ps=clamp(s,this.start,this.end)
    const i=min(floor(px),this.half-1),j=min(floor(ps),this.end-1)
    const low=this.row(j),high=this.row(j+1)
    const q=this.vertex(low,i,j),u=px-i,v=ps-j
    this.vertex(low,i+1,j)
    // Sample the next row at its own downrange coordinate, even before rendering.
    this.vertex(high,i,j+1);this.vertex(high,i+1,j+1)
    const at=(k:number)=>u+v<=1?
      low[q+k]*(1-u-v)+low[q+k+7]*u+high[q+k]*v:
      high[q+k+7]*(u+v-1)+low[q+k+7]*(1-v)+high[q+k]*(1-u)
    const height=at(0)
    if(abs(x)>126||s< -22||s>this.design.run+39)return {height,surface:'out'}
    if(at(5)<0)return {height,surface:'water',penaltyArea:'red'}
    if(at(3)<0)return {height,surface:'sand',lie:'drySand',bunkerId:String(this.sand.findIndex(p=>shape(p,x,s)<.25))}
    if(at(4)<0)return {height,surface:'green'}
    if(at(4)<1)return {height,surface:'fringe'}
    if(at(1)<0)return {height,surface:'tee'}
    if(at(2)<0)return {height,surface:'fairway'}
    return roughGround(height,x,z,at(2),2,10)
  }
  private makeTrees(){
    const h=this.design,r=stream(h.seed+999),density=landscapes[h.club.region][5]
    const list:TreeCollider[]=[]
    const canopy=this.range?1:h.canopy
    for(let i=0;i<(h.run+60)*density*canopy*2.7;i++){
      const s=r()*(h.run+60)-25
      const x=spine(h,s/h.run)+(i%2?-1:1)*(h.width+10+r()*94)
      if(abs(x)>143||hypot(x,s)<23||hypot(x-h.pin.x,s-h.run)<31)continue
      if(h.par===3&&abs(x-h.pin.x*s/h.run)<18)continue
      const cross=x-spine(h,s/h.run)
      if(!this.range){
        if(h.shore&&cross*h.side>0)continue
        // Leave a window from the tee into the first landing zone.
        const target=spine(h,.51)
        if(s>0&&s<h.run*.51&&abs(x-target*s/(h.run*.51))<15)continue
        if(s<35&&abs(x)<36)continue
        if(sin(s*.043+h.phase2)+cos(cross*.065+h.phase)>1.14)continue
      }
      const ground=this.sample(x,-s)
      if(ground.surface!=='rough'&&ground.surface!=='out')continue
      const scale=(.62+r()*.76)*(!this.range&&h.form==='orchard'?.72:1)
      const cactus=h.club.region==='desert'
      list.push({x,z:-s,baseY:ground.height,height:(cactus?11:13)*scale,trunkRadius:(cactus?.5:.32)*scale,
        crownRadius:(cactus?2:3.4)*scale,crownBase:4*scale})
    }
    return {list,index:treeIndex(list)}
  }
  get trees(){return (this.timber??=this.makeTrees()).list}
  treesNear(x:number,z:number){return (this.timber??=this.makeTrees()).index(x,z)}
}

export function playable(h:Design,roundIndex:number=0):Hole{
  const original=courseCard(h.club)[h.number-1]
  // Changing tournament rounds moves the cup and tee, never the green or hazards.
  return {id:'tour-'+h.club.id+'-'+h.number+'-'+roundIndex,number:h.number,par:h.par,
    pin:h.pin,tee:h.tee,length:distance(h.tee,h.pin),terrain:new TourTerrain(original)}
}
export function tourCourse(club:Club):Course{
  const holes=courseCard(club).map(h=>playable(h))
  return {id:'venue-'+club.id,name:club.name,holes}
}

export function drivingRange():Course {
  const length=350*YARD,tee={x:0,z:0},pin={x:0,z:-length}
  const design={...courseCard(clubs[0])[0],tee,pin,run:length,bend:0,width:52,rise:0,water:false}
  return {id:'driving-range',name:'Driving range',practiceRange:true,
    holes:[{id:'range',number:1,par:4,tee,pin,length,terrain:new TourTerrain(design,true)}]}
}

