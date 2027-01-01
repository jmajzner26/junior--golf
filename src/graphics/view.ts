/// <reference types="vite/client" />
import './sunrise.css'
import './clubhouse.css'
import './broadcast.css'
import './match.css'
import * as T from 'three'
import type { Game } from '../engine/game.ts'
import { CUP, RADIUS } from '../physics/shot.ts'
import { distance,display,FOOT,YARD } from '../shared/units.ts'
import { CameraRig, forecast } from './camera.ts'
import { greenMap } from './greenMap.ts'
import { guides } from './guides.ts'
import { cameraControls } from './controls.ts'
import { player } from '../animations/player.ts'
import { wardrobe } from '../animations/wardrobe.ts'
import { layoutFor,releaseLayout } from '../world/generator.ts'
import { releaseBrook } from '../world/course.ts'
import { foregroundGrass } from './grass.ts'
import { environment } from './weather.ts'

export function mountView(game: Game, host: HTMLElement, label: HTMLElement) {
  const scene=new T.Scene()
  const rig=new CameraRig()
  const camera=rig.camera
  const renderer=new T.WebGLRenderer({antialias:true})
  const world=environment(scene,renderer,layoutFor(game.store.getState().hole),game.store.getState().hole)
  host.append(renderer.domElement)
  const kit=wardrobe(host,game)
  const avatar=player(scene,game,kit.look)
  const controls=cameraControls(host,rig,game,kit.toggle)
  const closeKit=(event:PointerEvent)=>{if(kit.visible){event.stopPropagation();kit.close()}}
  renderer.domElement.addEventListener("pointerdown",closeKit)
  const {hole} = game.store.getState()
  const grass=foregroundGrass(scene,hole.terrain)
  const {x,z} = hole.pin
  const baseline = hole.terrain.sample(x,z).height

  function mesh(g:T.BufferGeometry,color:number) {
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    scene.add(m)
    return m
  }
  if(game.store.getState().course.practiceRange){
    for(const side of [-1,1]){
      const stripe=mesh(new T.PlaneGeometry(.18,300*YARD),0xfff4cf)
      stripe.rotation.x=-Math.PI/2
      stripe.position.set(side*15*YARD,.02,-200*YARD)
    }
    for(let yards=50;yards<=300;yards+=50){
      const ring=mesh(new T.RingGeometry(7.6,8,64),0xfff4cf)
      ring.rotation.x=-Math.PI/2
      ring.position.set(0,.025,-yards*YARD)
      const canvas=document.createElement('canvas')
      canvas.width=256;canvas.height=96
      const ctx=canvas.getContext('2d')!
      ctx.fillStyle='#103c34';ctx.fillRect(0,0,256,96)
      ctx.fillStyle='#fff8d9';ctx.font='bold 76px sans-serif';ctx.textAlign='center'
      ctx.fillText(String(yards),128,76)
      const sign=mesh(new T.PlaneGeometry(5,1.875),0xffffff)
      sign.material.map=new T.CanvasTexture(canvas)
      sign.material.map.colorSpace=T.SRGBColorSpace
      sign.position.set(yards%100?19:-19,.95,-yards*YARD)
    }
  }
  const cup=mesh(new T.CircleGeometry(CUP,48),0x14231d)
  cup.rotation.x=-Math.PI/2
  cup.position.set(x,baseline+.002,z)
  const rim=mesh(new T.RingGeometry(CUP,CUP+.006,48),0xf6f5eb)
  rim.rotation.copy(cup.rotation)
  rim.position.copy(cup.position)
  const target=mesh(new T.RingGeometry(.94,1,48),0xecff9a)
  target.rotation.copy(cup.rotation)
  target.position.set(x,baseline+.003,z)
  const pointer=mesh(new T.ConeGeometry(.55,.89,3),0xffdf87)
  pointer.material.depthTest=false
  pointer.material.transparent=true
  pointer.material.opacity=.95
  pointer.rotation.z=Math.PI
  pointer.renderOrder=7
  const pinDot=mesh(new T.CircleGeometry(1,28),0xff523d)
  pinDot.material.depthTest=false
  pinDot.material.fog=false
  pinDot.renderOrder=6
  pinDot.position.set(x,baseline+1,z)
  const flag = new T.Group()
  scene.add(flag)
  flag.position.set(x,baseline,z)
  for(let i=0;i<5;i++) {
    const segment=mesh(new T.CylinderGeometry(.012,.012,.46,8),i%2 ? 0xffffff : 0x202d2a)
    segment.castShadow=true
    segment.material.fog=false
    segment.position.y=(i+.5)*.46
    flag.add(segment)
  }
  const silk=document.createElement('canvas')
  silk.width=512
  silk.height=320
  const ink=silk.getContext('2d')!
  ink.fillStyle='#e12e24'
  ink.fillRect(0,0,512,320)
  ink.fillStyle='#fff8dc'
  ink.fillRect(0,0,17,320)
  ink.strokeStyle='#ffba89'
  ink.lineWidth=3
  ink.strokeRect(27,10,474,300)
  ink.font='italic 900 170px Arial'
  ink.textAlign='center'
  ink.fillText('D1',256,219)
  const fabric=new T.CanvasTexture(silk)
  fabric.colorSpace=T.SRGBColorSpace
  const cloth=new T.Mesh(new T.PlaneGeometry(.62,.38,24,8),
    new T.MeshLambertMaterial({map:fabric,side:T.DoubleSide,fog:false,emissive:0x420400}))
  cloth.castShadow=true
  cloth.position.set(.31,2.11,0)
  flag.add(cloth)
  const ball=new T.Mesh(new T.SphereGeometry(RADIUS,32,24),new T.MeshStandardMaterial({color:0xffffff,roughness:.45}))
  ball.material.transparent=true
  ball.renderOrder=4
  scene.add(ball)
  const occluded=mesh(new T.RingGeometry(.71,1,32),0xffefad)
  occluded.material.depthFunc=T.GreaterDepth
  occluded.material.transparent=true
  occluded.material.depthWrite=false
  occluded.material.opacity=.7
  occluded.renderOrder=8
  const shadow=mesh(new T.CircleGeometry(1,24),0x152f1c)
  shadow.material.transparent=true
  shadow.material.opacity=.57
  shadow.rotation.x=-Math.PI/2
  const guide=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0xffffff,dashSize:.09,gapSize:.07,transparent:true,opacity:.86}))
  const points=new T.BufferAttribute(new Float32Array(65*3),3)
  guide.geometry.setAttribute('position',points)
  guide.frustumCulled=false
  let previousGuide:ReturnType<typeof game.store.getState>['estimate']|undefined
  scene.add(guide)
  const aids=guides(scene,hole)
  const initial=game.store.getState()
  let plan=forecast(initial)
  const skyTag=document.createElement('div')
  skyTag.className='sky-tag'
  host.append(skyTag)
  const mapInset=greenMap(host,game)
  let estimate:typeof previousGuide
  const subscriptions=[
    game.on('shotStarted',()=>aids.reset()),
    game.on('restarted',()=>{aids.reset();rig.view='play'})
  ]
  const resize = new ResizeObserver(()=>{
    camera.aspect=host.clientWidth/Math.max(1,host.clientHeight)
    camera.updateProjectionMatrix()
    renderer.setSize(host.clientWidth,host.clientHeight)
  })
  resize.observe(host)
  const forward=new T.Vector3()
  const pin=new T.Vector3(x,baseline,z)
  const screen=new T.Vector3()

  let last=performance.now()
  function draw(now:number) {
    const dt=Math.min(.1,(now-last)/1000)
    last=now
    const time=now*.001
    const delta=avatar.tick(dt,camera)
    if(delta>0)game.advance(delta*(rig.mode==='Landing'?1:1.35))
    const state=game.store.getState()
    const {shot,ball:b,phase,weather}=state
    const p=b.position
    const moving=phase==='moving', done=phase==='complete'
    const left=distance(p,hole.pin)
    const near=left<14
    if(!moving&&!done&&state.swing.stage==='idle'&&state.estimate!==estimate){
      if(estimate||state.estimate!==initial.estimate)plan=forecast(state)
      estimate=state.estimate
      aids.paint(plan)
      const rise=Math.round((plan.aim.y-hole.terrain.sample(p.x,p.z).height)/FOOT)
      const length=plan.putt?left:state.estimate.carry
      skyTag.textContent=(plan.putt?'Pin ':'Carry ')+display(length,plan.putt)+'  /  '+(rise>0?'+':'')+rise+' ft'
    }
    const {map,fly,sky,range}=rig.update(state,plan,dt)
    controls.sync()
    if(kit.changed())avatar.redress()
    if(phase!=='ready'||state.swing.stage!=='idle')kit.close()
    const aerial=Math.max(sky,map,fly)
    avatar.update(state,dt,time,kit.visible,camera,1-T.MathUtils.smoothstep(aerial,0,.55))
    host.toggleAttribute('data-birdie',avatar.celebrating)
    const preview=kit.visible
    const play=aerial<.05
    const showSky=!preview&&phase==='ready'&&rig.view==='sky'
    skyTag.hidden=!showSky
    mapInset.update(showSky,shot.bearing)
    if(showSky)skyTag.style.opacity=String(T.MathUtils.smoothstep(sky,.65,1))
    if(sky>0&&sky<1)host.style.setProperty('--sky-fade',String(.72*sky*(1-sky)))
    else host.style.removeProperty('--sky-fade')
    forward.set(Math.sin(shot.bearing),0,-Math.cos(shot.bearing))
    const ground=hole.terrain.sample(p.x,p.z).height
    ball.position.copy(p)
    const scale=avatar.atImpact?1:Math.max(plan.putt?1.2:1.78,range*(moving?.22:.19))
    ball.scale.setScalar(scale)
    ball.position.y+=RADIUS*(scale-1)
    ball.material.emissive.setHex(0x606060)
    ball.material.fog=false
    ball.visible=!preview&&!done&&(fly<.5||map>.5)
    occluded.visible=moving&&play
    occluded.position.copy(ball.position)
    occluded.scale.setScalar(RADIUS*scale*1.42)
    occluded.quaternion.copy(camera.quaternion)
    shadow.position.set(p.x+.008,ground+.003,p.z+.003)
    shadow.scale.setScalar(RADIUS*scale*1.22)
    shadow.visible=!preview&&!done&&play
    target.visible=!preview&&near&&!done&&left>1&&play
    target.scale.setScalar(.11+.012*left)
    pointer.visible=target.visible&&phase==='ready'
    const size=Math.max(.075,camera.position.distanceTo(pin)*.018)
    pointer.scale.setScalar(size)
    pointer.position.set(x,baseline+size*.88,z)
    pointer.rotation.y=shot.bearing
    pinDot.visible=map>.66||sky>.66
    pinDot.quaternion.copy(camera.quaternion)
    pinDot.scale.setScalar(camera.position.distanceTo(pinDot.position)*.009)
    flag.visible=!preview&&map<.66&&(!near||!play)
    const flagScale=Math.max(1,camera.position.distanceTo(pin)/140)
    flag.scale.set(flagScale,flagScale,flagScale)
    const speed=Math.hypot(weather.wind.x,weather.wind.z)
    flag.rotation.y=speed>.1?Math.atan2(-weather.wind.z,weather.wind.x):-.24
    const verts=cloth.geometry.getAttribute('position')
    for(let i=0;i<verts.count;i++){
      const u=verts.getX(i)+.31,v=cloth.geometry.getAttribute('uv').getY(i)
      const wave=time*(3+Math.min(speed,12))-u*12+v*.73
      verts.setY(i,(v-.5)*.38+u*(.043*Math.sin(wave)-.16/(1+speed)))
      verts.setZ(i,u*(.065+Math.min(.13,speed*.023))*(Math.sin(wave)+.23*Math.sin(wave*2.27)))
    }
    verts.needsUpdate=true
    cloth.geometry.computeVertexNormals()
    guide.visible=!preview&&phase==='ready'&&plan.putt&&(play||showSky)
    if(guide.visible&&previousGuide!==estimate){
      previousGuide=estimate
      const len=Math.max(.01,Math.min(near?left-.15:14,near?6:14))
      for(let i=0;i<=64;i++){
        const a=p.x+forward.x*(.09+len*i/64),b=p.z+forward.z*(.09+len*i/64)
        points.setXYZ(i,a,hole.terrain.sample(a,b).height+.012,b)
      }
      points.needsUpdate=true
      guide.computeLineDistances()
    }
    aids.trail(time,ball.position,b.motion==='flight'&&controls.tracer.checked,camera)
    aids.update(time,!preview&&phase==='ready'&&state.swing.stage==='idle',
      !preview&&controls.grid.checked&&!done&&((play&&(plan.putt||near))||(showSky&&sky>.65)))
    pin.y=baseline+(near?0:2.4*flagScale)
    screen.copy(pin).project(camera)
    label.hidden=preview||!play || moving || done || Math.abs(screen.x)>.87 || screen.z>1 || near
    const minTop=host.clientWidth<680?235:175
    label.style.left=(screen.x+1)*50+'%'
    label.style.top=Math.max(minTop,(1-screen.y)*.5*host.clientHeight-10)+'px'
    grass(p.x,p.z,phase==='ready',controls.quality.selectedIndex,time)
    world.draw(camera,controls,weather,time,dt,Math.max(map,sky*.65),p)
  }
  renderer.setAnimationLoop(draw)
  return ()=>{
    renderer.setAnimationLoop(null)
    resize.disconnect()
    subscriptions.forEach(off=>off())
    controls.dispose()
    skyTag.remove()
    mapInset.dispose()
    host.style.removeProperty('--sky-fade')
    renderer.domElement.removeEventListener("pointerdown",closeKit)
    host.removeAttribute("data-birdie")
    kit.dispose()
    avatar.dispose()
    scene.traverse(obj=>{
      if(obj instanceof T.Mesh || obj instanceof T.Line) {
        obj.geometry.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
        if(obj instanceof T.InstancedMesh) obj.dispose()
      }
    })
    world.dispose()
    releaseLayout()
    releaseBrook()
    renderer.dispose()
    renderer.domElement.remove()
  }
}
