import * as T from 'three'
import type { Rig } from './model.ts'
import type { ClubModel } from './clubs.ts'
import { RADIUS } from '../physics/shot.ts'

const V=T.Vector3,Q=T.Quaternion
const {clamp,smoothstep,lerp}=T.MathUtils
const up=new V(0,1,0),down=new V(0,-1,0),zAxis=new V(0,0,1)
const plane=new V(.83,.556,0).normalize()
export type Pose={
  time:number,back:number,through:number,attack:number,settle:number,
  chip:boolean,sand:boolean,walk:number,reaction:number,joy:boolean,preview:boolean,
  feet:[number,number],scale:number
}
const unit=(n:number)=>clamp(n,0,1)
const yaw=(a:number)=>new Q().setFromAxisAngle(up,a)
const lean=(a:number)=>new Q().setFromAxisAngle(zAxis,-a)
function turn(b:T.Bone,goal:T.Quaternion,parent:T.Quaternion){
  b.quaternion.copy(parent).invert().multiply(goal)
}

// Solve in unmirrored model space. The parent group reflects the complete rig,
// including both grip offsets, so handedness never swaps the elbow poles.
function solve(a:T.Bone,b:T.Bone,end:T.Bone,start:T.Vector3,target:T.Vector3,pole:T.Vector3,
    parent:T.Quaternion,tip:T.Quaternion,l1:number,l2:number){
  const ray=target.clone().sub(start)
  const d=Math.max(.001,ray.length())
  ray.normalize()
  const reach=Math.max(1,d/(l1+l2-.001))
  const first=l1*reach,second=l2*reach
  const along=(first*first-second*second+d*d)/(2*d)
  const bend=Math.sqrt(Math.max(0,first*first-along*along))
  const elbow=pole.addScaledVector(ray,-ray.dot(pole)).normalize().multiplyScalar(bend)
    .addScaledVector(ray,along).add(start)
  const q1=new Q().setFromUnitVectors(down,elbow.clone().sub(start).normalize())
  const q2=new Q().setFromUnitVectors(down,target.clone().sub(elbow).normalize())
  turn(a,q1,parent)
  turn(b,q2,q1)
  turn(end,tip,q2)
  b.position.y=-first
  end.position.y=-second
}
const take=new T.CatmullRomCurve3([
  new V(),new V(-.018,.047,.277),new V(-.102,.225,.487),
  new V(-.224,.493,.522),new V(-.35,.735,.418)
],false,'catmullrom',.48)
const release=new T.CatmullRomCurve3([
  new V(),new V(.004,.059,-.302),new V(-.088,.278,-.567),
  new V(-.31,.629,-.537),new V(-.55,.756,-.316)
],false,'catmullrom',.48)

export function pose(rig:Rig,club:ClubModel,m:Pose){
  const {pelvis,spine,chest,neck,head,limbs}=rig
  const {putter}=club
  const {back,through,time,sand,chip}=m
  const reaction=Math.sin(Math.PI*m.reaction)
  const pump=m.joy?Math.sin(Math.PI*unit(m.reaction*1.55)):0
  const walking=1-smoothstep(m.walk,.57,1)
  const step=Math.sin(m.walk*Math.PI*3)*walking
  const upright=Math.max(walking,m.preview?1:0,reaction)
  const resting=m.settle*(1-upright)
  const breath=resting*Math.sin(time*2.25)
  const finish=putter?0:smoothstep(through,.32,.96)
  const stance=putter?.146:chip?.125:sand?.31:club.wood?.249:.206
  const bodyX=club.grip.x-(putter?.37:.427)
  const press=putter?0:m.attack
  const hips=putter?0:-.71*back+1.53*through+.38*press*(1-through)
  const shoulders=putter?0:-1.55*back+1.99*through+.12*press*(1-through)
  const transfer=putter?0:.049*back-.137*through-.043*press*(1-through)
  const hipX=bodyX-.01*back+.039*finish
  const height=.886+Math.min(0,...m.feet)*.68+.018*back+.034*finish-.022*press*(1-through)-(sand?.031:0)
    +.005*breath+upright*.032+.016*Math.abs(step)+.036*pump
  pelvis.position.set(hipX,height,(club.wood?.067:.018)+transfer)
  pelvis.quaternion.copy(yaw(hips))
  const flex=lerp(putter?.625:sand?.61:.545,.067,Math.max(finish,upright))+.009*breath
  const trunk=lean(flex).multiply(yaw(lerp(hips,shoulders,.41)))
  const shoulder=lean(flex).multiply(yaw(shoulders))
    .multiply(new Q().setFromAxisAngle(new V(1,0,0),putter?(through-back)*.22:.044-.12*through))
  turn(spine,trunk,pelvis.quaternion)
  turn(chest,shoulder,trunk)
  const headTurn=lerp(0,1.42,smoothstep(through,.22,.87))+.14*resting*Math.sin(.8*time)
  const nod=(m.joy?-.23:.48)*reaction
  const gaze=yaw(headTurn-.16*back+(m.joy?0:.32*reaction*Math.sin(m.reaction*15))).multiply(lean(lerp(.75,.12,Math.max(finish,upright))+nod))
  const neckRotation=shoulder.clone().slerp(gaze,.57)
  turn(neck,neckRotation,shoulder)
  turn(head,gaze,neckRotation)
  const thorax=pelvis.position.clone().add(spine.position.clone().applyQuaternion(pelvis.quaternion))
    .add(chest.position.clone().applyQuaternion(trunk))
  // Tangency to the spherical ball moves down the face with increasing loft.
  const ball=new V(0,1-Math.sin(club.loft),Math.cos(club.loft)).multiplyScalar(RADIUS/m.scale)
  const grip=club.grip.clone().add(ball)
  const action=through-back

  if(putter){
    grip.z-=action*.128
    grip.y+=action*action*.009
  }else{
    grip.add((back>0?take:release).getPoint(unit(Math.abs(action))))
    grip.z-=press*.036*smoothstep(Math.abs(action),0,.32)*(1-through)
  }
  const wag=resting*(.036+.013*Math.sin(4*time)+.009*Math.sin(7*time))
  grip.z+=wag*.37
  const hinge=putter?action*.166:action*(2.14+2.07*smoothstep(Math.abs(action),.15,.93))
    +through*.64+press*back*(1-back)*-1.37
  const rot=new Q().setFromAxisAngle(putter?new V(1,0,0):plane,hinge-wag*.65)
  if(!putter)rot.premultiply(yaw(-finish*.73))
  const relaxed=new V(bodyX+.215,.848,.247)
  grip.lerp(relaxed,upright)
  rot.slerp(lean(-.43).multiply(new Q().setFromAxisAngle(new V(1,0,0),-.44)),upright)
  const shaft=club.axis.clone().applyQuaternion(rot)
  // Keep both palms locked on the handle. Pull the common grip inward
  // when the arc would exceed arm length plus shoulder-blade travel.
  const sockets=limbs.map(({sign})=>new V(0,.146,sign*.177*rig.size).applyQuaternion(shoulder).add(thorax))
  for(let pass=0;pass<2;pass++)sockets.forEach((socket,i)=>{
    const ray=grip.clone().addScaledVector(shaft,-limbs[i].sign*.044).sub(socket)
    const d=ray.length()
    if(d>.646&&Math.abs(action)>.001)grip.addScaledVector(ray,(.646-d)/d*smoothstep(Math.abs(action),0,.15))
  })
  club.root.quaternion.copy(rot)
  club.root.position.copy(grip).sub(club.grip.clone().applyQuaternion(rot))
  for(let i=0;i<2;i++){
    const {upper,elbow,hand,hip,knee,foot,sign}=limbs[i]
    const shoulderPoint=sockets[i]
    const hipPoint=hip.position.clone().applyQuaternion(pelvis.quaternion).add(pelvis.position)
    const heel=sign===1?finish:0
    const footTarget=new V(bodyX+.097+step*.19*sign,.076+m.feet[i]+heel*.113+.064*Math.max(0,-step*sign),
      sign*stance+.028-heel*.088)
    const footRotation=yaw(-sign*(sign<0?.27:.09)+heel*.57).multiply(lean(heel*.79))
    solve(hip,knee,foot,hipPoint,footTarget,new V(1,0,sign*.23),pelvis.quaternion,footRotation,.442,.432)
    const wrist=grip.clone().addScaledVector(shaft,-sign*.044)
    if(sign===-1){
      wrist.lerp(new V(bodyX+.16-step*.15,.86,-.206),upright)
      if(!m.joy)wrist.lerp(new V(bodyX+.22,1.48,-.08),reaction**3)
      wrist.lerp(new V(bodyX+.322,1.58,-.247),pump)
    }
    const reach=wrist.clone().sub(shoulderPoint)
    shoulderPoint.addScaledVector(reach.normalize(),Math.max(0,wrist.distanceTo(shoulderPoint)-.606))
    upper.position.copy(shoulderPoint).sub(thorax).applyQuaternion(shoulder.clone().invert())
    const palm=rot.clone().multiply(new Q().setFromUnitVectors(up,club.axis))
      .multiply(yaw(sign*1.32))
    const elbowPole=new V(-1,-.38,sign*.69).applyQuaternion(yaw(shoulders*.7))
    solve(upper,elbow,hand,shoulderPoint,wrist,elbowPole,shoulder,palm,.313,.295)
  }
  return {bodyX,stance}
}
export function arc(power:number,putt:boolean,chip:boolean,sand:boolean){
  return unit(Math.pow(unit(power/1.1),.79)*(putt?1:chip?.58:1.045)+(sand?.075:0))
}
