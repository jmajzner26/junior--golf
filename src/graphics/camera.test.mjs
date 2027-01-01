import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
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
  // Leave room for the camera to frame a sideways roll beside the carry marker.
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
  for(const p of [plan.aim,edited.estimate.finish]){
    const screen=new Vector3(p.x,terrain.sample(p.x,p.z).height,p.z).project(camera)
    assert.ok(Math.abs(screen.x)<.6&&Math.abs(screen.y)<.6&&screen.z<1)
  }
  assert.equal(read(),edited)
  assert.ok(game.swingClick())
  assert.equal(read().swing.stage,'backswing')
  for(let i=0;i<30;i++)tick()
  assert.equal(rig.view,'play')
  assert.equal(tick().sky,0)
})
