import * as T from 'three'
import { rounded,tailor } from './model.ts'
import type { GolfClub } from '../shared/index.ts'

// Original in-game profiles. Shape parameters are in mm relative to the sweet
// spot. Both the close-up and the playing model use these same parts.
const nickel=0xa4afbb,silver=0xd8e0e6,black=0x151a21,graphite=0x343e4a,gunmetal=0x657381
const gold=0xe3b05a,blue=0x289ee7,red=0xd63239,green=0xaed539,teal=0x4edad5
type IronShape='cavity'|'bridge'|'forged'|'hollow'|'split'|'muscle'
type IronSpec=[IronShape,number,number,number,number,number]
// Back shape, toe reach, toe height, sole depth, finish and insert.
const irons:Record<string,IronSpec>={
  stock:['cavity',49,38,18,nickel,teal],
  x2:['bridge',53,42,23,silver,red],rsi:['split',54,40,21,gunmetal,red],
  g400:['cavity',55,45,24,nickel,0xe09955],ap2:['forged',48,39,17,silver,red],
  sim2:['bridge',56,45,25,silver,blue],zx5:['split',50,40,20,silver,0xc84942],
  jpx:['forged',51,41,19,nickel,0x446fc6],qi:['cavity',56,44,26,silver,blue],
  i230:['split',49,40,18,nickel,black],apex:['muscle',51,42,21,silver,gunmetal],
  p790:['hollow',52,41,21,silver,graphite],p770:['muscle',47,37,16,nickel,black],
  t150:['forged',46,38,16,silver,graphite]
}
type WoodSpec=[number,number,number,number,number]
// Length, width, rear weight position, reinforcement style and trim.
const woods:Record<string,WoodSpec>={
  stock:[98,113,0,0,teal],m2:[106,119,-6,1,green],xr16:[101,115,8,2,red],xr:[96,113,7,2,red],
  g400:[110,123,0,3,0xe69754],f9:[103,119,0,4,0xffd230],sim2:[106,121,9,1,blue],
  tsi2:[101,116,0,0,red],ltdx:[105,120,-7,4,gold],smoke:[108,119,-12,2,0x66c0ed],
  qi10:[114,124,0,1,0x3c8de5],g430:[115,125,3,3,green],gt2:[100,117,0,0,silver],
  qi35:[109,122,10,4,0xb0f7ba],qi4d:[112,121,0,5,0x63c5ea],g410:[105,118,1,3,red],
  rogue:[102,116,9,2,gold],'hy-m2':[92,108,0,1,green],'hy-g410':[90,110,-5,3,red],
  'hy-sim':[97,112,4,1,blue],'hy-qi10':[99,114,5,4,blue],'hy-gt':[93,107,0,0,silver]
}
type PutterSpec=['blade'|'round'|'fang'|'spider'|'twin'|'square',number,number,number]
const putters:Record<string,PutterSpec>={
  stock:['fang',58,gunmetal,teal],anser:['blade',32,silver,black],rossie:['round',69,black,red],
  cleveland:['blade',36,nickel,blue],'2ball':['twin',86,silver,red],tp:['blade',34,silver,blue],
  seven:['fang',81,black,red],spiderx:['spider',85,0x9c6850,silver],ai:['square',84,black,blue],
  newport:['blade',30,silver,red],spider:['spider',89,graphite,red],phantom:['fang',76,nickel,gold],
  fastback:['round',55,nickel,red]
}
const wedges:Record<string,[number,number,number,number]>={
  stock:[48,44,nickel,teal],'588':[47,46,gunmetal,blue],md3:[53,49,nickel,green],
  sm6:[49,46,0xb8a894,red],cbx:[55,50,nickel,blue],mg2:[49,47,black,silver],
  jaws:[54,51,silver,blue],sm8:[51,46,gunmetal,silver],rtx6:[52,50,black,blue],
  sm9:[50,48,silver,red],s159:[51,49,nickel,black],mg4:[52,49,0xb69470,red],
  sm10:[49,49,silver,gold]
}

type Point=[number,number]
export type Label={anchor:T.Object3D;width:number;height:number;dark:boolean}
export function buildHead(root:T.Group,club:GolfClub,loft:number,part:(g:T.BufferGeometry,c:number)=>T.Mesh){
  const code=club.modelCode??'stock'
  const putt=club.kind==='putter',wood=club.kind==='wood',wedge=club.kind==='wedge'&&club.id!=='PW'
  const body=new T.Group()
  root.add(body)
  body.scale.setScalar(.001)
  const mark=new T.Object3D()
  const label:Label={anchor:mark,width:0,height:0,dark:false}
  let surface=body
  function plane(angle:number,x=0,y=0,z=0){
    const next=new T.Group()
    next.rotation.x=angle
    next.position.set(x,y,z)
    body.add(next)
    surface=next
  }
  function stamp(x:number,y:number,z:number,w:number,h:number,dark=false){
    mark.position.set(x,y,z)
    surface.add(mark)
    Object.assign(label,{width:w,height:h,dark})
  }
  function mesh(g:T.BufferGeometry,c:number){
    const m=part(g,c)
    surface.add(m)
    return m
  }
  function bar(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=.35,angle=0){
    const m=mesh(rounded(w,h,d,Math.min(r,w*.49,h*.49,d*.49)),c)
    m.position.set(x,y,z)
    m.rotation.z=angle
  }
  function cap(x:number,y:number,z:number,r:number,d:number,c:number){
    mesh(new T.CylinderGeometry(r,r,d,32).rotateX(Math.PI/2),c).position.set(x,y,z)
  }
  function weight(x:number,y:number,z:number,r:number,c:number){
    cap(x,y,z,r,1.8,black)
    cap(x,y,z+1,r*.8,1.2,c)
    cap(x,y,z+1.7,r*.37,.5,graphite)
    bar(x,y,z+2,r*.52,r*.1,.2,silver)
  }
  function plate(path:Point[],z:number,d:number,c:number,r=.45){
    const shape=new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)))
    const edge=Math.min(r,d*.44)
    const g=new T.ExtrudeGeometry(shape,{depth:d-2*edge,bevelThickness:edge,bevelSize:edge,
      bevelSegments:3,curveSegments:8})
    mesh(g,c).position.z=z+edge
  }
  function grooves(n:number,w:number,step:number,center:number){
    // Leave the contact plane uninterrupted at the center of the face.
    for(let i=0;i<n;i++){
      const y=(i-(n-1)/2)*step+center
      bar(0,y,0,w,.54,.14,graphite,.06)
    }
  }
  let accent=teal
  if(wood){
    const [length,width,offset,style,trim]=woods[code]??woods.stock
    accent=trim
    const scale=club.id==='D'?1:club.id==='4I'?.68:club.id==='5W'?.78:.84
    const w=width*scale*.5,l=length*scale,h=club.id==='D'?1:scale*.88
    // Curved carbon shell behind a separate, lofted striking face.
    mesh(tailor([[-19*h,w*.66,l*.35,0,l*.48],[-15*h,w*.92,l*.45,0,l*.51],
      [3*h,w,l*.48,0,l*.52],[20*h,w*.92,l*.41,0,l*.49],
      [29*h,w*.69,l*.32,0,l*.44],[33*h,w*.32,l*.16,0,l*.39]],40),black)
    plane(loft)
    bar(0,0,5,1.55*w,39*h,10,style===1?graphite:gunmetal,4)
    grooves(8,w*1.22,h*4,0)
    plane(0)
    bar(0,33*h,36*scale,2.5,1,11,silver)
    // Underside with individual rails and movable weights.
    plane(Math.PI/2,0,-19*h,0)
    plate([[-.72*w,.14*l],[.72*w,.14*l],[.85*w,.5*l],[.61*w,.78*l],
      [.2*w,.91*l],[-.28*w,.91*l],[-.67*w,.75*l],[-.84*w,.47*l]],-6,6.5,graphite,1.2)
    for(const dir of [-1,1]){
      const X=(n:number)=>n*w*dir
      plate([[X(.71),l*.15],[X(.88),l*.45],[X(.63),l*.75],[X(.23),l*.91],
        [X(.52),l*.66],[X(.63),l*(.26+style*.03)]],-2,4,style===0?black:silver,1)
      plate([[X(.64),l*.18],[X(.72),l*.42],[X(.58),l*.64],[X(.51),l*.59]],.5,2,trim)
      if(style===3)for(let i=0;i<3;i++)bar(X(.52+.08*i),.38*l,3,2,20*scale,3,black,1,-dir*.1)
      if(style===5||style===2)weight(X(.5),l*.27,3,7*scale,nickel)
      if(style===5)weight(X(.36),l*.75,3,8*scale,trim)
    }
    if(style===1)plate([[-w*.75,l*.48],[0,l*.67],[w*.66,l*.57],[0,l*.75]],.5,3,trim)
    if(style===4)weight(0,l*.24,1,8*scale,nickel)
    if(style!==5)weight(offset*scale,l*.81,2,8*scale,trim)
    bar(0,.13*l,1,1.18*w,3,3,nickel,1)
    stamp(0,.46*l,2,w*.99,21*scale,true)
  }else if(putt){
    const [shape,depth,finish,trim]=putters[code]??putters.stock
    accent=trim
    const blade=shape==='blade',fang=shape==='fang',spider=shape==='spider'
    const w=blade?57:51
    bar(0,-5,12,w*2,30,24,finish,3.6)
    bar(0,-5,.46,w*1.54,20,1,blade?nickel:0xebede7,.4)
    if(blade)grooves(12,70,1.25,-5)
    plane(-Math.PI/2)
    for(const side of [-1,1]){
      const X=(n:number)=>side*n
      if(blade||fang){
        plate([[X(w-2),-15],[X(w-5),-depth+3],[X(blade?31:20),-depth+2],
          [X(26),-26],[X(19),-15]],-18,blade?22:19,finish,2)
        if(fang)bar(X(34),-depth*.59,2,2.2,depth*.63,2,0xffffff,.6,side*.09)
      }else if(spider){
        plate([[X(48),-16],[X(48),-54],[X(36),-depth+6],[X(18),-depth+5],[X(28),-28]],
          -18,20,graphite,2)
        weight(X(34),-depth+15,3,8,trim)
      }
    }
    if(blade){
      bar(0,-depth+3,-12,82,9,11,finish,2.5)
      bar(0,-16,10,1.9,13,1,black)
      plane(0)
      for(let i=-1;i<=1;i++)cap(i*10,-.5,24.4,3,1,trim)
      stamp(0,-12,depth+2,39,8)
      plane(-Math.PI/2)
    }else{
      const z=shape==='round'?depth:depth-4
      const back:Point[]=shape==='round'||shape==='twin'?
        Array.from({length:25},(_,i)=>[48*Math.cos(i*Math.PI/24),-18-(z-18)*Math.sin(i*Math.PI/24)]):
        [[45,-16],[42,-z+6],[34,-z],[-34,-z+6],[-45,-16]]
      if(fang)bar(0,-32,-9,69,26,17,graphite,5)
      else if(spider){
        plate([[33,-17],[17,-z],[0,-z-3],[-17,-z],[-33,-17]],-18,21,finish,2)
        plate([[-20,-19],[20,-19],[10,-z+5],[-10,-z+5]],3,2,silver)
      }else plate(back,-18,22,finish,2)
      if(shape==='twin'){
        for(const y of [-33,-65])cap(0,y,6,15.5,3,0xf7f7f5)
      }else if(shape==='square'){
        for(let i=0;i<3;i++)bar(0,-32-18*i,5,80-i*5,9,2,silver)
      }else bar(0,-(fang?32:z*.59),6,2,fang?25:z*.67,1,spider?black:0xffffff)
      stamp(0,-11,10.4,45,12,finish!==silver&&finish!==nickel)
    }
    for(const side of [-1,1])weight(side*39,-13,10.5,5,trim)
  }else{
    plane(loft)
    if(wedge){
      const [w,h,finish,trim]=wedges[code]??wedges.stock
      accent=trim
      const lip=club.id==='60'?3:club.id==='54'?1:0
      plate([[-43,-7],[-31,-11],[18,-13],[w-5,-9],[w,8],[w-1,29],[w-8,h-2],
        [w-21,h+lip],[-18,19],[-31,16],[-43,24]],0,10,finish,1.9)
      plate([[-40,-6],[w-3,-8],[w-4,16],[11,8],[-35,8]],8,10,finish,1.9)
      if(code==='cbx'||code==='md3'||code==='jaws'){
        plate([[-23,17],[w-11,h-8],[w-9,23],[12,13]],10,2,black)
        for(let i=0;i<4;i++)cap(-15+i*13,17+2.7*i,12,2.3,1,trim)
      }else{
        const n=code==='sm10'?3:code==='sm9'?2:1
        for(let i=0;i<n;i++)bar(26-i*5,25,10.4,2.8,13,.9,trim,.4,-.42)
        if(code==='mg4'||code==='mg2')weight(-19,16,10,4,black)
      }
      grooves(14,62,3.25,10)
      stamp(2,-1,18.4,57,15,finish===black||finish===gunmetal)
    }else{
      const [shape,width,height,depth,finish,trim]=irons[code]??irons.stock
      // A compact, taller toe on scoring irons and a wider sole on long irons.
      const step=Math.max(-1,Math.min(1,(loft-32*Math.PI/180)/.21))
      const w=width-2*step,h=height+4*step,d=depth-1.2*step
      accent=trim
      const wide=shape==='bridge'||shape==='cavity'
      const toe=w-4,heel=-39
      const outline:Point[]=[[-43,-8],[heel,-13],[14,-15],[toe,-13],[w,2],[w,h-6],
        [w-7,h],[-21,14],[-34,14],[-43,22]]
      plate(outline,0,9,finish,1.8)
      const low:Point[]=[[heel,-10],[toe,-11],[toe+1,6],[8,2],[heel,2]]
      if(wide||shape==='split'){
        plate([[-35,0],[toe,-3],[toe-2,h-6],[-25,11]],9,3,black,1)
        plate(low,8,d-8,finish,1.7)
        for(const [side,x] of [[-1,-29],[1,toe-6]]){
          const top=side<0?10:h-9
          plate([[x-5,0],[x+5,-1],[x+5,top],[x-4,top-2]],9,d-11,finish,1)
        }
        if(shape==='bridge'){
          plate([[-26,7],[4,6],[toe-9,h-9],[toe-8,h-18],[5,1]],12,d-10,nickel,1)
          bar(21,13,d+2.4,35,2,1,trim,.4,.68)
        }else if(shape==='split'){
          plate([[0,1],[toe-11,21],[toe-12,9],[14,2]],12,4,nickel)
          bar(19,10,16.5,24,2,1,trim,.3,.52)
        }else{
          plate([[-22,6],[toe-9,h-12],[toe-9,15],[9,7]],12,3,graphite)
          bar(5,12,15.6,50,2,1,trim,.25,.29)
        }
        stamp(2,-5,d+.35,52,10)
      }else{
        const edge=shape==='hollow'?21:shape==='muscle'?16:12
        plate([[-38,-9],[toe-2,-10],[toe,edge+6],[1,edge-4],[-34,10]],8,d-8,finish,1.7)
        if(shape==='forged'){
          plate([[-22,12],[toe-5,h-7],[toe-5,22],[0,14]],9,2,graphite)
          bar(12,19,11,38,1.5,1,trim,.3,.32)
        }
        if(shape==='muscle')bar(4,11,d+.3,63,1,.6,trim,.23,.08)
        if(code==='p790'||code==='p770')weight(toe-5,0,d,4,graphite)
        stamp(0,-.5,d+.4,52,16)
      }
      grooves(10,63,3.3,3.3)
    }
  }
  return {accent,label}
}
