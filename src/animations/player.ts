import * as T from 'three'
import type { Game } from '../engine/game.ts'
import type { GameState } from '../shared/index.ts'
import { golferModel, type Look } from './model.ts'
import { arc,pose } from './motion.ts'
import { clubModel } from './clubs.ts'

const {smoothstep,clamp,lerp}=T.MathUtils
const V=T.Vector3
function dispose(obj:T.Object3D){
  obj.traverse(m=>{
    if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose()}
    if(m instanceof T.SkinnedMesh)m.skeleton.dispose()
  })
  obj.removeFromParent()
}

export function player(scene:T.Scene,game:Game,look:Look){
  let rig=golferModel(look)
  const root=new T.Group()
  root.name='Tournament player'
  const state=()=>game.store.getState()
  const anchor=new V()
  const clubs=new Map(state().golfer.clubs.map(c=>[c.id,clubModel(c)]))
  root.add(rig.body)
  clubs.forEach(model=>{root.add(model.root);model.root.visible=false})
  scene.add(root)
  // Soft contact underneath each planted foot, including on lower graphics presets.
  const pads=[-1,1].map(()=>{
    const m=new T.Mesh(new T.PlaneGeometry(.39,.20),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.012,.026,.016,.58*(1.-smoothstep(.12,.5,length(v-.5))));}'
    }))
    scene.add(m)
    return m
  })
  let phase='idle',age=0,hand=1,heading=0,hit=false,pending=false,walk=1,reaction=0,joy=false
  let effort=0,sand=false,chip=false,settle=1,back=0,through=0
  let active=clubs.get(state().shot.clubId)!
  const held=new T.Vector3(),orientation=new T.Quaternion()
  let hold=false
  function setup(s:GameState){
    anchor.copy(s.ball.position)
    anchor.y=s.hole.terrain.sample(anchor.x,anchor.z).height
    heading=s.shot.bearing
    hand=s.golfer.handedness==='left'?-1:1
    active=clubs.get(s.shot.clubId)!
    sand=s.ball.surface==='sand'
    chip=!sand&&(s.swing.shotType==='chip'||(active.wedge&&s.shot.power<.48))
  }
  setup(state())
  const subs=[
    game.on('backswing',()=>{reaction=0;walk=1;through=0;age=0}),
    game.on('shotStarted',input=>{
      const s=state()
      setup(s)
      pending=hit=true
      effort=arc(input.power,active.putter,chip,sand)
      reaction=0;age=0;walk=1;back=through=settle=0
    }),
    game.on('shotEnded',result=>{
      hit=pending=hold=false
      const s=state()
      if(s.course.practiceRange){
        joy=false
        reaction=through=age=back=0
        walk=settle=1
        setup(s)
        return
      }
      joy=result.holed&&s.strokes<s.hole.par
      const bad=result.penalty>0||result.strike?.grade==='Poor'||result.strike?.grade==='Mishit'
      reaction=(joy||bad) ? .0001 : 0
      walk=!reaction&&!result.holed&&result.distance>3?0:1
      age=through=back=0
      if(!result.holed)setup(s)
      else{
        anchor.set(s.hole.pin.x,s.hole.terrain.sample(s.hole.pin.x,s.hole.pin.z).height,s.hole.pin.z)
        heading=s.shot.bearing
      }
    }),
    game.on('restarted',()=>{
      pending=hit=hold=joy=false
      reaction=age=through=back=0;walk=1;settle=1;setup(state())
    })
  ]
  // Do not consume the engine's first flight frame before drawing contact.
  function tick(dt:number,camera:T.PerspectiveCamera){
    if(pending){
      pending=false
      held.copy(camera.position)
      orientation.copy(camera.quaternion)
      hold=true
      return 0
    }
    if(!hit)return dt
    age+=dt
    return dt*lerp(active.putter?.72:.23,1,smoothstep(age,.34,.76))
  }
  function update(s:GameState,dt:number,time:number,preview:boolean,camera:T.PerspectiveCamera,framingWeight=1){
    const {swing}=s
    const scaled=look.height/173
    const idle=s.phase==='ready'&&swing.stage==='idle'
    if(s.phase==='ready')setup(s)
    if(!idle)preview=false
    let attack=0
    if(hit){
      const end=active.putter?.88:chip?.72:1
      const u=clamp(age/(active.putter?.52:.68),0,1)
      through=effort*end*(1-(1-u)**(active.putter?2:3.2))
      if(age===0)phase='impact'
      else phase=u<.86?'follow-through':'finish'
      attack=1-smoothstep(u,0,.6)
      if(hold){
        const mix=smoothstep(age,active.putter?.17:.62,active.putter?.51:1.15)
        camera.position.lerp(held,1-mix)
        camera.quaternion.slerp(orientation,1-mix)
        if(mix===1)hold=false
      }
    }else if(swing.stage==='backswing'){
      phase=swing.power<.24?'takeaway':'backswing'
      back=arc(swing.power,active.putter,chip,sand)
      settle*=Math.exp(-dt*16)
    }else if(swing.stage==='downswing'){
      const u=clamp(1+(swing.errorMs??-swing.downswingMs)/swing.downswingMs,0,1)
      phase=u<.16?'transition':'downswing'
      // A late click waits just short of the ball, never hits it twice.
      back=arc(swing.power,active.putter,chip,sand)*(1-.984*u**2.45)
      attack=smoothstep(u,.12,.95)
      settle=0
    }else{
      back*=Math.exp(-dt*11)
      settle=lerp(settle,1,1-Math.exp(-dt*7))
      walk=Math.min(1,walk+dt/1.12)
      if(reaction>0){
        reaction+=dt/(joy?2.05:1.49)
        if(reaction>=1)reaction=0
      }
      phase=preview?'fitting':reaction?(joy?'birdie':'frustration'):walk<1?'walk':
        time%7<1.7?'idle':time%7<3.8?'waggle':'address'
    }
    const angle=-heading
    root.rotation.y=angle
    root.scale.set(hand*scaled,scaled,scaled)
    root.position.copy(anchor)
    const X=active.grip.x-(active.putter?.37:.427)
    const stance=active.putter?.146:chip?.125:sand?.31:active.wood?.249:.206
    const right=new V(1,0,0).applyAxisAngle(new V(0,1,0),angle)
    const front=new V(Math.sin(heading),0,-Math.cos(heading))
    const entry=1-smoothstep(walk,0,.94)
    root.position.addScaledVector(right,-hand*entry*.69).addScaledVector(front,-entry*.19)
    const framing=preview?0:framingWeight*(hit?1-smoothstep(age,.52,1.1):1)
    camera.zoom=lerp(1,Math.min(1,camera.aspect/.89)*(active.putter?.74:1)/Math.max(1,scaled),framing)
    camera.updateProjectionMatrix()
    if(preview){
      root.rotation.y+=hand*(-1.16+.16*Math.sin(time*.72))
      const pivot=new V(X*hand*scaled,0,0).applyAxisAngle(new V(0,1,0),root.rotation.y)
      root.position.copy(anchor).sub(pivot)
      const focus=anchor.clone().add(new V(0,.91*scaled,0))
      camera.position.copy(focus).addScaledVector(front,-Math.max(2.79,1.65/camera.aspect)*scaled)
      camera.fov=46
      camera.updateProjectionMatrix()
      camera.lookAt(focus)
      const narrow=camera.aspect<.89
      camera.setViewOffset(camera.aspect*1000,1000,narrow?0:134,narrow?178:0,camera.aspect*1000,1000)
    }else if(camera.aspect<1.06&&framing){
      const shift=-hand*framing*.163*(1-smoothstep(camera.aspect,.52,1.06))
      camera.setViewOffset(camera.aspect*1000,1000,shift*camera.aspect*1000,0,camera.aspect*1000,1000)
    }else if(camera.view?.enabled)camera.clearViewOffset()
    if(reaction>0&&s.phase==='complete'){
      const focus=anchor.clone().addScaledVector(right,X*hand*scaled)
      focus.y+=.92*scaled
      camera.position.copy(focus).addScaledVector(front,-2.48*scaled).addScaledVector(right,hand*1.46*scaled)
      camera.lookAt(focus)
    }
    camera.updateMatrixWorld()
    root.updateMatrixWorld()
    const feet:[number,number]=[0,0]
    const terrain=s.hole.terrain
    for(let i=0;i<2;i++){
      const a=root.localToWorld(new V(X+.097,0,(i?1:-1)*stance+.028))
      feet[i]=clamp((terrain.sample(a.x,a.z).height-anchor.y)/scaled,-.18,.18)
    }
    const visible=!hit||age<1.65
    root.visible=visible
    pads.forEach(m=>m.visible=visible)
    if(!visible)return
    clubs.forEach(c=>c.root.visible=c===active)
    pose(rig,active,{time,back,through,attack,settle:phase==='waggle'?settle:settle*.48,
      chip,sand,walk,reaction,joy,preview,feet,scale:scaled})
    root.updateMatrixWorld(true)
    pads.forEach((pad,i)=>{
      const foot=rig.limbs[i].foot
      const a=foot.localToWorld(new V(.052,-.074,0))
      pad.position.set(a.x,terrain.sample(a.x,a.z).height+.006,a.z)
      pad.rotation.set(-Math.PI/2,0,root.rotation.y)
    })
    root.userData.pose=phase
  }
  return {root,update,tick,get contact(){return active.face},get atImpact(){return hit&&age===0},
    get celebrating(){return reaction>0&&joy},get motion(){return phase},
    redress(){dispose(rig.body);rig=golferModel(look);root.add(rig.body)},
    dispose(){subs.forEach(off=>off());pads.forEach(dispose);dispose(root)}}
}
