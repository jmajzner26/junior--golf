import * as T from 'three'
import type { GolfClub } from '../shared/index.ts'
import { rounded,tailor } from './model.ts'
const V=T.Vector3
export function clubModel(club:GolfClub){
  const root=new T.Group()
  root.name=club.name
  const wood=club.kind==='wood',putter=club.kind==='putter',wedge=club.kind==='wedge'
  const driver=wood&&club.range>228
  const steel=0xbac9d3,chrome=0xf3f8ff,carbon=0x172434,rubber=0x172028,accent=0x19b99e
  const materials=new Map<number,T.MeshStandardMaterial>()
  function part(g:T.BufferGeometry,color:number){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({
      color,metalness:color===steel||color===chrome?.48:.13,roughness:color===rubber?.91:.3
    }))
    const m=new T.Mesh(g,materials.get(color)!)
    m.castShadow=true
    root.add(m)
    return m
  }
  function block(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=.002,tilt=0){
    part(rounded(w,h,d,r).rotateX(tilt).translate(x,y,z),c)
  }
  const length=club.length??(wood?(driver?1.15:1.08):putter?.865:wedge?.898:.9+club.range*.00053)
  const gripLength=length-.115
  const hosel=new V(wood?-.048:-.042,.002,putter?.014:.009)
  const slope=putter?.266:wood?.58:wedge?.379:.449
  const axis=new V(-slope,Math.sqrt(1-slope*slope),-.042).normalize()
  const grip=hosel.clone().addScaledVector(axis,gripLength)
  function tube(start:number,end:number,a:number,b:number,c:number){
    const g=new T.CylinderGeometry(b,a,end-start,12)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis))
    g.translate(...hosel.clone().addScaledVector(axis,(start+end)/2).toArray())
    part(g,c)
  }
  tube(0,.057,.011,.0075,steel)
  tube(.052,.069,.008,.007,carbon)
  tube(.065,length-.238,.005,.007,wood?carbon:steel)
  tube(.07,.081,.0056,.0056,accent)
  tube(length-.25,length,putter?.016:.0115,putter?.018:.014,rubber)
  tube(length-.246,length-.237,.015,.015,accent)
  tube(length-.008,length,.015,.015,chrome)
  const loft=putter?0:wood?.13:wedge?.79:.41
  if(wood){
    const d=driver?1:.84
    part(tailor([[-.021,.041,.038,0,.05],[-.012,.057,.05,0,.052],[.008,.061,.052,0,.053],
      [.023,.057,.046,0,.05],[.036,.031,.024,0,.037]]).scale(d,1,d),carbon)
    block(0,0,.0045/Math.cos(loft),.092*d,.042,.009,steel,.004,loft)
    block(.001,.034,.033,.005,.003,.025,chrome)
    block(0,.018,.091*d,.068,.004,.004,accent)
  }else if(putter){
    block(0,-.006,.013,.114,.029,.026,steel,.005)
    block(0,-.006,.002,.079,.022,.004,carbon)
    for(const sign of [-1,1])block(.045*sign,-.011,.043,.023,.018,.058,carbon,.006)
    block(0,-.007,.032,.074,.013,.037,steel)
    block(0,.001,.034,.003,.002,.034,chrome)
  }else{
    const y=wedge?.011:.014
    const z=y*Math.tan(loft)+.0065/Math.cos(loft)
    block(0,y,z,.094,.054,.013,wedge?0x969daa:steel,.003,loft)
    block(.003,.004,.019,.087,.015,.016,carbon,.005,loft)
    block(0,.005,.031,.05,.006,.003,accent,.001,loft)
    block(.04,y,z+.004,.02,.045,.013,steel,.006,loft)
  }
  if(!putter)for(let i=-3;i<=3;i++){
    const y=i*.004+(wood?0:.015)
    block(0,y,y*Math.tan(loft)+.0007,.065,.0009,.001,carbon,.0003,loft)
  }
  // Origin of the club is the sweet spot. Positive Z is behind the ball.
  const face=new T.Object3D()
  face.name='Sweet spot'
  root.add(face)
  return {root,face,axis,grip,putter,wood,wedge,loft}
}
export type ClubModel=ReturnType<typeof clubModel>
