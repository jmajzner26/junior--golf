import * as T from 'three'
import type { GameState } from '../shared/index.ts'
import { distance } from '../shared/units.ts'
import { simulate } from '../physics/shot.ts'
import { resolveStrike } from '../physics/strike.ts'
import { meter } from '../gameplay/swing.ts'

export type View = 'play'|'target'|'overview'|'sky'
const V=T.Vector3, {smoothstep,lerp,clamp}=T.MathUtils

// Sample a centered strike and the two sides of the timing window without
// issuing a command to the live match. This is a guide, not a probability.
export function forecast(state:GameState){
  const {hole,ball,shot,golfer,weather}=state
  const club=golfer.clubs.find(c=>c.id===shot.clubId)!
  const setup=meter(state)
  const putt=club.kind==='putter'
  function landing(error:number){
    const strike=resolveStrike(club,ball.surface,shot.bearing,golfer.handedness??'right',setup,error,
      hole.terrain.sample(ball.position.x,ball.position.z),weather,shot)
    const path=simulate(hole,ball,club,shot,weather,strike,undefined,true)
    const p=putt?path.finish:path.landingPoint
    return new V(p.x,hole.terrain.sample(p.x,p.z).height,p.z)
  }
  const target=putt?state.estimate.finish:state.estimate.landing
  const aim=new V(target.x,hole.terrain.sample(target.x,target.z).height,target.z)
  const forward=new V(Math.sin(shot.bearing),0,-Math.cos(shot.bearing))
  const side=new V(-forward.z,0,forward.x)
  const errors=[-45,-22,22,45].map(ms=>landing(ms).sub(aim))
  const depth=Math.max(.2,...errors.map(d=>Math.abs(d.dot(forward))))
  const width=Math.max(.16,...errors.map(d=>Math.abs(d.dot(side))))
  return {aim,forward,side,depth,width,putt}
}
export type Forecast=ReturnType<typeof forecast>

export class CameraRig {
  camera=new T.PerspectiveCamera(49,1,.028,1600)
  mode='Address'
  view:View='play'
  broadcast=false
  private first=true
  private focus=new V()
  private angle=0
  private pitch=0
  private returning=false
  private lastMotion='rest'
  private travelled=0
  private strike=new V()
  private zoom=49
  private blend=0
  private fly=0
  private map=0
  private sky=0
  private skyFocus=new V()
  private skyRange=0
  private lateral=0
  private elevation=1.48
  private back=3.85
  update(s:GameState,plan:Forecast,dt:number){
    const {camera}=this
    const {ball,phase,hole,shot}=s
    const p=new V().copy(ball.position)
    const ground=(x:number,z:number)=>hole.terrain.sample(x,z).height
    const moving=phase==='moving', done=phase==='complete'
    if(moving||done||s.swing.stage!=='idle') this.view='play'
    const alpha=(rate:number)=>this.first?1:1-Math.exp(-rate*dt)
    const height=Math.max(0,p.y-ground(p.x,p.z)-.02135)
    if(!moving)this.strike.copy(p)
    this.travelled=p.distanceTo(this.strike)
    const air=ball.motion==='flight'
    const putt=plan.putt
    const approach=air&&ball.velocity.y<0?1-smoothstep(height/Math.max(1,-ball.velocity.y),.12,1.25):0
    const landing=moving&&!putt&&(ball.motion==='roll'||approach>.2)
    const flight=moving&&!putt?smoothstep(this.travelled,0,17):0
    const tv=this.broadcast&&moving&&!putt
    this.mode=this.view==='sky'?'Sky':this.view==='overview'?'Overview':this.view==='target'?'Target':tv?'Broadcast':
      done?'Cup':putt?'Putting':landing?'Landing':moving?'Flight':'Address'
    const velocity=ball.velocity
    const heading=air?Math.atan2(velocity.x,-velocity.z):shot.bearing
    const delta=heading-this.angle
    this.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*alpha(moving?7:2.8)
    const fwd=new V(Math.sin(this.angle),0,-Math.cos(this.angle))
    const side=new V(-fwd.z,0,fwd.x)
    this.blend=lerp(this.blend,air?approach:landing?1:0,alpha(5))
    const impact=this.lastMotion==='flight'&&ball.motion==='roll'
    this.lastMotion=ball.motion
    const follow=alpha(impact?3:4.4)
    this.back=lerp(this.back,done?2.2:putt?2.65:3.85+flight*(tv?10:11-6*this.blend),follow)
    this.lateral=lerp(this.lateral,flight*(tv?24:3.9*this.blend),follow)
    this.elevation=lerp(this.elevation,done?1.55:putt?.91:1.48+flight*(tv?6:4.5-3*this.blend),follow)
    const base=p.clone().addScaledVector(fwd,-this.back).addScaledVector(side,this.lateral)
    base.y+=this.elevation
    // Keep sightlines above intervening slopes on both sides of a ridge.
    for(let i=1;i<=12;i++){
      const t=i/12,a=p.clone().lerp(base,t)
      base.y=Math.max(base.y,p.y+(ground(a.x,a.z)+.28*t-p.y)/t)
    }
    const dist=distance(p,plan.aim)
    const center=plan.aim.clone().addScaledVector(plan.forward,plan.putt?0:-plan.depth*.64)
    const lookout=center.clone().addScaledVector(plan.forward,-clamp(dist*.12,3,28))
    lookout.y+=clamp(Math.max(plan.depth*3.95,dist*.135),3,95)
    const mid=new V((hole.tee.x+hole.pin.x)/2,(ground(hole.tee.x,hole.tee.z)+ground(hole.pin.x,hole.pin.z))/2,(hole.tee.z+hole.pin.z)/2)
    const landscape=camera.aspect>1.18
    const overhead=Math.max(182,hole.length*(landscape?1.49/camera.aspect:1.68))
    this.fly=clamp(this.fly+(this.view==='target'?1:-1)*dt/1.45,0,1)
    this.map=clamp(this.map+(this.view==='overview'?1:-1)*dt/1.6,0,1)
    // Ease the camera up and over a crest, keeping the shot bearing upright.
    // Dampen target jumps when switching clubs or crossing a hazard.
    const skyView=this.view==='sky'
    const skyStep=dt/(skyView?1.25:s.swing.stage==='idle'&&!moving?1.05:.42)
    const track=this.sky===0?1:alpha(8)
    this.sky=clamp(this.sky+(skyView?1:-1)*skyStep,0,1)
    if(this.sky>0&&skyView){
      const finish=s.estimate.finish
      const roll=distance(plan.aim,finish)
      const range=Math.max(clamp(dist*.48,plan.putt?4:10,92),roll*3.6)
      const target=plan.aim.clone().addScaledVector(plan.forward,-range*(camera.aspect<.85?.024:.065))
      const shift=.5*smoothstep(roll/range,.09,.27)
      target.x+=(finish.x-plan.aim.x)*shift
      target.z+=(finish.z-plan.aim.z)*shift
      this.skyRange=lerp(this.skyRange,range,track)
      this.skyFocus.lerp(target,track)
    }
    const ease=(u:number)=>u*u*u*(10+u*(-15+6*u))
    const fly=ease(this.fly),map=ease(this.map),sky=ease(this.sky)
    const offset=base.sub(p).lerp(lookout.sub(center),fly)
    offset.y+=Math.min(16,dist*.12)*4*fly*(1-fly)
    // Smooth the look point after a penalty resets the ball to its previous lie.
    if(!this.first&&!moving&&this.focus.distanceTo(p)>15)this.returning=true
    if(this.returning&&!moving){
      this.focus.lerp(p,alpha(5))
      if(this.focus.distanceTo(p)<.04)this.returning=false
    }else this.focus.copy(p)
    const look=this.focus.clone().lerp(center,fly).lerp(this.skyFocus,sky).lerp(mid,map)
    // Interpolate viewing distance logarithmically so that a 600 m climb
    // never consumes most of the angular change in its first frame.
    const reach=lerp(offset.length(),this.skyRange,sky)+Math.min(25,dist*.1)*4*sky*(1-sky)
    const radius=Math.exp(lerp(Math.log(reach),Math.log(overhead),map))
    const pitch=Math.atan2(offset.y,Math.hypot(offset.x,offset.z))
    const tilt=lerp(lerp(pitch,Math.PI*.43,sky),Math.PI/2-.0002,map)
    const rawYaw=Math.atan2(offset.x,offset.z)
    const yaw=lerp(rawYaw+Math.round((-this.angle-rawYaw)/(2*Math.PI))*2*Math.PI,-this.angle,sky)
    const eye=new V(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
      .multiplyScalar(radius).add(look)
    eye.y=Math.max(eye.y,ground(eye.x,eye.z)+.6)
    camera.position.copy(eye)
    const fov=lerp(lerp(putt?42:49-flight*(tv?22:8+4*this.blend),48,fly),48,map)
    this.zoom=lerp(this.zoom,fov,alpha(5))
    camera.fov=this.zoom
    camera.updateProjectionMatrix()
    const desired=done?.045:putt?.134:moving?.045:.19
    this.pitch=lerp(this.pitch,desired,alpha(5))
    camera.up.set(0,1,0)
    camera.lookAt(look)
    camera.rotateZ(((landscape?Math.PI/2:0)-yaw)*map)
    camera.rotateX(this.pitch*(1-fly)*(1-map)*(1-sky))
    camera.updateMatrixWorld()
    this.first=false
    return {map,fly,sky,range:eye.distanceTo(p)}
  }
}
