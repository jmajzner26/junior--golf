import * as T from 'three'
import type { GolfClub } from '../shared/index.ts'
import { buildHead } from './clubHeads.ts'
const V=T.Vector3
export function clubModel(club:GolfClub){
  const root=new T.Group()
  root.name=club.name
  const wood=club.kind==='wood',putter=club.kind==='putter',wedge=club.kind==='wedge'
  const driver=wood&&club.id==='D'
  const steel=0xbac9d3,chrome=0xf3f8ff,carbon=0x172434,rubber=0x172028
  const materials=new Map<number,T.MeshStandardMaterial>()
  function part(g:T.BufferGeometry,color:number){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({
      color,metalness:color===rubber?.03:color===carbon?.24:.58,roughness:color===rubber?.91:.32
    }))
    const m=new T.Mesh(g,materials.get(color)!)
    m.castShadow=true
    root.add(m)
    return m
  }
  const loft=putter?0:club.loft??(wood?.13:wedge?.79:.41)
  const {accent,label}=buildHead(root,club,loft,part)
  const length=club.length??(wood?(driver?1.15:1.08):putter?.865:wedge?.898:.9+club.range*.00053)
  const gripLength=length-.115
  const heel=driver?.048:wood?(club.id==='4I'?.031:.038):.042
  const hosel=new V(-heel,.002,putter?.014:.009)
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
  // Origin of the club is the sweet spot. Positive Z is behind the ball.
  const face=new T.Object3D()
  face.name='Sweet spot'
  root.add(face)
  return {root,face,axis,grip,putter,wood,wedge,loft,label}
}
export type ClubModel=ReturnType<typeof clubModel>
