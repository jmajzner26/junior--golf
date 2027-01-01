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
    for(const view of ['target','overview','play']){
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
    for(const mode of ['Address','Target','Overview','Putting','Cup',...(tv?['Broadcast']:['Flight','Landing'])])
      assert.ok(modes.has(mode),mode)
  })
}
