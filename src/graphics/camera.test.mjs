import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { guides } from './guides.ts'
import { simulate } from '../physics/shot.ts'
import { createGame } from '../engine/game.ts'
import { golfer } from '../engine/demo/fixture.ts'
import { course } from '../world/course.ts'
import { CameraRig, forecast } from './camera.ts'

for(const [fps,tv] of [[60,false],[30,true],[15,false]]){
  test('Highland Brook through the cup at '+fps+' FPS'+(tv?' with broadcast':''),()=>{
    const game=createGame(course,golfer)
    const rig=new CameraRig()
    const {camera}=rig
    camera.aspect=fps===15?.51:1.72
    rig.broadcast=tv
    const read=game.store.getState
    let plan=forecast(read())
    const modes=new Set()
    let prev=null
    const dt=1/fps
    function frame(){
      game.advance(dt)
      const state=read()
      rig.update(state,plan,dt)
      modes.add(rig.mode)
      const eye=camera.position
      assert.ok(eye.y>=state.hole.terrain.sample(eye.x,eye.z).height+.59)
      if(prev)assert.ok(prev.angleTo(camera.quaternion)<Math.max(.55,dt*12),'camera rotation '+prev.angleTo(camera.quaternion)+' in '+rig.mode)
      prev=camera.quaternion.clone()
      if(state.phase==='moving'){
        const p=new Vector3().copy(state.ball.position).project(camera)
        assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.82&&p.z<1,'lost ball '+p.toArray())
      }
    }
    function wait(){for(let i=0;i<fps*2;i++)frame()}
    wait()
    for(const view of ['sky','target','overview','sky','play']){
      rig.view=view
      wait()
      if(view==='overview'){
        for(const p of [read().hole.tee,read().hole.pin])
          {
            const screen=new Vector3(p.x,0,p.z).project(camera)
            assert.ok(Math.abs(screen.y)<.88&&Math.abs(screen.x)<.88)
          }
      }
    }
    for(let i=0;i<6&&read().phase!=='complete';i++){
      assert.ok(game.hit(0))
      for(let j=0;j<fps*40&&read().phase==='moving';j++)frame()
      plan=forecast(read())
      wait()
    }
    assert.equal(read().phase,'complete')
    for(const mode of ['Address','Sky','Target','Overview','Putting','Cup',...(tv?['Broadcast']:['Flight','Landing'])])
      assert.ok(modes.has(mode),mode)
  })
}

test('Sky View clears a ridge, tracks changes and returns without altering the shot',()=>{
  const original=course.holes[0]
  const terrain={sample(x,z){
    const sample=original.terrain.sample(x,z)
    const hill=16*Math.exp(-(((z+108)/32)**2))
    return {...sample,height:sample.height+hill}
  }}
  const game=createGame({...course,holes:[{...original,terrain}]},golfer)
  const read=game.store.getState
  const rig=new CameraRig()
  const {camera}=rig
  camera.aspect=.46
  let plan=forecast(read())
  const tick=()=>rig.update(read(),plan,1/60)
  tick()
  const initial=camera.position.clone(),state=read()
  rig.view='sky'
  let previous=initial
  for(let frame=0;frame<90;frame++){
    const {sky}=tick()
    if(frame===32)assert.ok(sky>0&&sky<1)
    const eye=camera.position
    assert.ok(eye.distanceTo(previous)<9)
    assert.ok(eye.y>terrain.sample(eye.x,eye.z).height+.59)
    previous=eye.clone()
  }
  assert.equal(read(),state)
  assert.ok(camera.position.y>plan.aim.y+50)
  const projected=plan.aim.clone().project(camera)
  // Keep first contact centered even if the ball would roll sideways.
  assert.ok(Math.abs(projected.x)<.1&&Math.abs(projected.y)<.25&&projected.z<1)
  rig.view='play'
  for(let i=0;i<70;i++)tick()
  assert.ok(initial.distanceTo(camera.position)<1e-5)
  assert.equal(read(),state)
  rig.view='sky'
  for(let i=0;i<90;i++)tick()
  assert.ok(game.configure({bearing:state.shot.bearing+.09,power:.67}))
  plan=forecast(read())
  const edited=read()
  for(let i=0;i<90;i++)tick()
  const carry=plan.aim.clone().project(camera)
  assert.ok(Math.abs(carry.x)<.1&&Math.abs(carry.y)<.25&&carry.z<1)
  assert.equal(read(),edited)
  assert.ok(game.swingClick())
  assert.equal(read().swing.stage,'backswing')
  for(let i=0;i<30;i++)tick()
  assert.equal(rig.view,'play')
  assert.equal(tick().sky,0)
})

test('blue preview follows perfect flight through first contact and never previews a putt',()=>{
  const game=createGame(course,golfer,0,{wind:{x:4,z:1}})
  const read=game.store.getState
  const scene=new Scene()
  const aids=guides(scene,read().hole)
  const line=scene.children.find(c=>c.isLine2)
  assert.ok(line.material.transparent&&line.material.opacity<1)
  for(const patch of [{power:1},{bearing:.07,power:.72,shape:-.6}]){
    assert.ok(game.configure(patch))
    const state=read()
    const plan=forecast(state)
    const {hole,ball,shot,weather,estimate}=state
    const club=golfer.clubs.find(c=>c.id===shot.clubId)
    const path=simulate(hole,ball,club,{...shot,timing:0},weather)
    assert.ok(path.landing>0&&path.landing<path.frames.length-1)
    assert.ok(estimate.rollout>0)
    assert.ok(plan.arc.length>2)
    for(let i=0;i<plan.arc.length-1;i++){
      const frame=path.frames[Math.floor(i*path.landing/(plan.arc.length-1))]
      assert.deepEqual(plan.arc[i].toArray(),[frame.position.x,frame.position.y,frame.position.z])
    }
    assert.equal(plan.arc.at(-1).x,estimate.landing.x)
    assert.equal(plan.arc.at(-1).z,estimate.landing.z)
    aids.paint(plan)
    aids.update(0,true,false)
    assert.ok(line.visible)
    assert.equal(line.geometry.attributes.instanceEnd.count,plan.arc.length-1)
    aids.update(0,false,false)
    assert.ok(!line.visible)
    assert.equal(read(),state)
  }
  assert.ok(game.configure({clubId:golfer.clubs.find(c=>c.kind==='putter').id}))
  const putt=forecast(read())
  assert.equal(putt.arc.length,0)
  aids.paint(putt)
  aids.update(0,true,true)
  assert.ok(!line.visible)
})
