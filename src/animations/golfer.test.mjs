import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3,Raycaster} from 'three'
import {course} from '../world/course.ts'
import {createGame} from '../engine/game.ts'
import {golfer} from '../engine/demo/fixture.ts'
import {RADIUS} from '../physics/shot.ts'
import {player} from './player.ts'
import {defaults} from './model.ts'

function setup(field=course){
  let time=0
  const game=createGame(field,golfer,0,undefined,()=>time)
  const look={...defaults}
  const scene=new Scene(),camera=new PerspectiveCamera(49,1.7,.02,1500)
  const p=player(scene,game,look)
  const read=game.store.getState
  function draw(t,dt=1/60){
    time=t
    const d=p.tick(dt,camera)
    if(d)game.advance(d)
    p.update(read(),dt,t/1000,false,camera)
    return p.motion
  }
  function start(hand,clubId,bearing=0,lock=1136){
    game.restart()
    game.setHandedness(hand)
    game.configure({clubId,bearing})
    draw(0)
    assert.ok(game.swingClick())
    assert.equal(draw(80),'takeaway')
    draw(lock)
    assert.ok(game.swingClick())
    assert.equal(draw(lock),'transition')
  }
  return {p,game,look,scene,draw,read,start}
}

test('rendered faces touch at impact for the entire bag, both hands and all timing offsets',()=>{
  const {p,game,look,read,start,draw,scene}=setup()
  for(const height of [145,198]){
    look.height=height
    look.build=height===145?0:2
    p.redress()
    for(const club of golfer.clubs)for(const hand of ['left','right'])for(const offset of [-80,0,85]){
      start(hand,club.id,hand==='left'?-.22:.19,height===145?530:1080)
      const t=read().swing.impactAtMs+offset
      assert.equal(draw(t),'downswing')
      assert.ok(game.swingClick())
      assert.equal(draw(t),'impact')
      const center=new Vector3().copy(read().ball.position)
      const ray=p.contact.getWorldPosition(new Vector3()).sub(center)
      assert.ok(Math.abs(ray.length()-RADIUS)<1e-7)
      const hits=new Raycaster(center,ray.normalize()).intersectObject(p.contact.parent)
      assert.ok(Math.abs(hits[0]?.distance-RADIUS)<.0001,club.id+' '+hits[0]?.distance)
      assert.equal(draw(t+16),'follow-through')
    }
  }
  p.dispose()
  assert.equal(scene.children.length,0)
})

test('mirror both wrists and club path, shorten partial shots, and release into finish',()=>{
  const {p,game,start,draw,read}=setup()
  function pose(hand,lock){
    start(hand,'D',0,lock)
    return [p.contact,...['lead wrist','trail wrist','pelvis','lead ankle'].map(name=>p.root.getObjectByName(name))]
      .map(obj=>obj.getWorldPosition(new Vector3()))
  }
  const right=pose('right',1136),left=pose('left',1136)
  right.forEach((v,i)=>assert.ok(v.clone().multiply(new Vector3(-1,1,1)).distanceTo(left[i])<1e-6))
  assert.ok(pose('left',340)[0].y<left[0].y)
  const t=read().swing.impactAtMs
  draw(t)
  game.swingClick()
  draw(t)
  for(let i=1;i<=45;i++)draw(t+i*16)
  assert.equal(p.motion,'finish')
  p.dispose()
})

test('walk between shots and celebrate birdie, clear on restart',()=>{
  const {p,game,draw,read}=setup()
  const seen=new Set()
  for(let i=0;i<3;i++){
    assert.ok(game.hit())
    for(let j=0;j<800;j++){
      seen.add(draw(j*33,1/30))
      if(read().phase!=='moving')break
    }
    for(let j=0;j<36;j++)seen.add(draw(j*33,1/30))
  }
  assert.ok(seen.has('walk')&&seen.has('birdie'))
  game.restart()
  assert.equal(draw(0),'idle')
  assert.ok(!p.celebrating)
  p.dispose()
})

test('sand opens the stance, chip narrows it, and a mishit triggers frustration',()=>{
  function stance(surface){
    const hole=course.holes[0]
    const field={...course,holes:[{...hole,terrain:{sample(x,z){
      const sample=hole.terrain.sample(x,z)
      return Math.hypot(x,z)<1?{...sample,surface}:sample
    }}}]}
    const {game,p,draw,read}=setup(field)
    assert.ok(game.configure({clubId:'54',power:.3}))
    draw(0)
    const ankle=name=>p.root.getObjectByName(name+' ankle').getWorldPosition(new Vector3())
    const width=ankle('lead').distanceTo(ankle('trail'))
    game.swingClick()
    draw(410)
    game.swingClick()
    const t=read().swing.impactAtMs+250
    draw(t)
    game.swingClick()
    draw(t)
    for(let i=1;i<=550&&read().phase==='moving';i++)draw(t+i*33,1/30)
    assert.equal(p.motion,'frustration')
    p.dispose()
    return width
  }
  assert.ok(stance('sand')>stance('fairway')*2)
})
