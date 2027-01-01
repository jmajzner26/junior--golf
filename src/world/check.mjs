import assert from 'node:assert/strict'
import * as T from 'three'
import {land} from '../graphics/land.ts'
import {course,terrain,crossings,length,bunkers} from './course.ts'
import {createGame} from '../engine/game.ts'
import {golfer} from '../engine/demo/fixture.ts'

const scene=new T.Scene()
land(scene,new T.Texture())
const down=new T.Vector3(0,-1,0),ray=new T.Raycaster()
let count=0
for(let i=0;i<400;i++){
  const x=((i*43.3721)%87)-43,s=((i*7.9117)%420)-10
  if(crossings.some(d=>Math.abs(x-d.x)<=d.halfWidth&&s>=d.from&&s<=d.to))continue
  ray.set(new T.Vector3(x,40,-s),down)
  const [hit]=ray.intersectObjects(scene.children)
  assert.ok(Math.abs(hit.point.y-terrain.sample(x,-s).height)<1e-6)
  count++
}
for(const d of crossings){
  for(let s=d.from;s<d.to;s+=.25){
    const ground=terrain.sample(d.x,-s)
    assert.equal(ground.height,d.height(s))
    assert.equal(ground.surface,'rough')
  }
}
for(const [x,s] of bunkers)assert.equal(terrain.sample(x,-s).surface,'sand')
assert.equal(terrain.sample(22,-58).surface,'water')
assert.equal(terrain.sample(-31,-316).surface,'water')
assert.equal(terrain.sample(0,-length).surface,'green')
assert.equal(terrain.sample(0,0).surface,'tee')
assert.equal(terrain.sample(1e5,1e5).surface,'out')
const game=createGame(course,golfer)
for(let i=0;i<6&&game.store.getState().phase!=='complete';i++){
  game.hit(0)
  for(let frame=0;frame<360;frame++)game.advance(.1)
}
assert.equal(game.store.getState().phase,'complete')
console.log(count,'mesh intersections verified. Both bridges, hazards, tee, pin and full hole passed.')
