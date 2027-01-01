import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture, Raycaster, Vector3 } from 'three'
import { schedule } from '../src/data/career.ts'
import { layout, venue } from '../src/data/fields.ts'
import { clubs, courseCard, host, routing, spine } from '../src/gameplay/venues.ts'
import { TourTerrain, tourCourse } from '../src/gameplay/courseTerrain.ts'
import { land } from '../src/graphics/land.ts'
import { course, golfer } from '../src/engine/demo/fixture.ts'
import { createGame } from '../src/engine/game.ts'

const events=Array.from({length:52},(_,i)=>schedule(i)).flat()
test('every event has an exclusive host across all tiers, stable between seasons',()=>{
  assert.equal(events.length,66)
  assert.equal(new Set(events.map(t=>host(t).name)).size,events.length)
  assert.equal(new Set(clubs.map(c=>c.region)).size,9)
  assert.equal(host(events[0]).city,'Edmonton')
  for(const t of events){
    assert.equal(host({...t,week:t.week+52}),host(t))
    assert.equal(venue(course,t,0).name,host(t).name)
    assert.equal(tourCourse(host(t)).holes.length,18)
    assert.equal(new Set(courseCard(host(t)).map(h=>h.kind)).size,18)
  }
})

test('all 1,188 holes have distinct routing and hazards independent of tee distance and name',()=>{
  const seen=new Set()
  let water=0
  for(const t of events){
    let par=0
    for(let i=0;i<18;i++){
      const h=layout(t,i),terrain=new TourTerrain(h)
      const sample=p=>terrain.sample(p.x,p.z)
      par+=h.par
      for(let round=0;round<4;round++){
        const variant=routing(t,i+18*round)
        assert.equal(sample(variant.tee).surface,'tee')
        assert.equal(sample(variant.pin).surface,'green')
        assert.ok(Number.isFinite(sample(variant.pin).height))
      }
      // Coordinates relative to the tee-to-green line exclude raw yardage and heading.
      const key=JSON.stringify([
        [.2,.4,.6,.8].map(u=>Math.round(spine(h,u)-h.pin.x*u)),
        terrain.sand.map(p=>[Math.round(p.x-h.pin.x*p.s/h.run),Math.round(100*p.s/h.run)]),
        terrain.ponds.map(p=>[Math.round(p.w),Math.round(p.d)])
      ])
      assert.ok(!seen.has(key),h.club.name+' #'+h.number)
      seen.add(key)
      if(h.water){
        const wet=terrain.ponds.some(p=>[-.64,0,.64].some(f=>terrain.sample(p.x+f*p.w,-p.s).surface==='water'))
        assert.ok(wet,h.club.name+' #'+h.number+' water')
        water++
      }
      if(h.par>3){
        const safe=[.25,.36,.44,.54,.64,.74].filter(u=>{
          const x=spine(h,u)
          return [0,-12,12].some(dx=>terrain.sample(x+dx,-u*h.run).surface==='fairway')
        })
        assert.ok(safe.length>=2,h.club.name+' #'+h.number+' landing zones')
      }
    }
    assert.equal(par,72)
  }
  assert.equal(seen.size,1188)
  assert.ok(water>250&&water<1080)
})

test('Edmonton island, alpine and desert meshes match actual collision heights',()=>{
  for(const [index,n] of [[0,1],[5,2],[2,4]]){
    const terrain=tourCourse(clubs[index]).holes[n].terrain
    const scene=new Scene(),texture=new Texture()
    land(scene,texture,undefined,terrain)
    const ray=new Raycaster(),down=new Vector3(0,-1,0)
    for(let i=0;i<22;i++){
      const x=61*Math.sin(i*9.55),z=-terrain.design.run*i/22
      ray.set(new Vector3(x,90,z),down)
      const hit=ray.intersectObjects(scene.children)[0]
      assert.ok(Math.abs(hit.point.y-terrain.sample(x,z).height)<1e-5)
    }
    terrain.release()
    scene.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
    texture.dispose()
  }
})

test('every landscape can launch and settle a simulated tournament shot',()=>{
  for(const region of new Set(clubs.map(c=>c.region))){
    const club=clubs.find(c=>c.region===region)
    const game=createGame(tourCourse(club),golfer)
    assert.ok(game.hit())
    game.advance(60)
    const {lastShot,ball}=game.store.getState()
    assert.ok(lastShot.carry>0)
    assert.ok(Object.values(ball.position).every(Number.isFinite))
  }
})

const calendar=stage=>Array.from({length:52},(_,i)=>schedule(i,stage)).flat()
const allStops=[...events,...calendar('College'),...calendar('PGA Tour')]

test('all 90 stops use independent courses in the playable round and the course book',()=>{
  assert.equal(allStops.length,90)
  assert.equal(new Set(allStops.map(t=>host(t).id)).size,90)
  assert.equal(new Set(allStops.map(t=>host(t).name)).size,90)
  assert.equal(clubs.length,90)
  const cards=new Set()
  for(const t of allStops){
    const club=host(t)
    const next=schedule(t.week+52,t.stage).find(s=>s.id===t.id)
    assert.equal(host(next),club)
    const card=courseCard(club)
    const key=card.map(h=>h.kind).sort((a,b)=>a-b).join()
    assert.ok(!cards.has(key),club.name+' reuses a shuffled design list')
    cards.add(key)
    for(let i=0;i<18;i++){
      const h=venue(course,t,i).holes[0]
      assert.equal(h.terrain.design,card[i])
      assert.equal(h.number,i+1)
      assert.equal(h.terrain.sample(h.pin.x,h.pin.z).surface,'green')
      for(let round=1;round*18<t.holes;round++){
        const later=venue(course,t,round*18+i).holes[0]
        assert.equal(later.terrain.design,h.terrain.design)
        assert.notDeepEqual(later.pin,h.pin)
        assert.equal(later.terrain.sample(later.pin.x,later.pin.z).surface,'green')
      }
    }
  }
})

test('all 1,620 playable holes differ by sampled surfaces and relief independent of names or yardage',()=>{
  const seen=new Map()
  for(const t of allStops)for(let i=0;i<18;i++){
    const hole=venue(course,t,i).holes[0]
    const h=hole.terrain.design
    const key=[]
    const at=(u,offset)=>hole.terrain.sample(u*h.pin.x+offset,-u*h.run)
    const start=at(0,0).height
    for(let row=1;row<=12;row++){
      const u=row/12
      for(let x=-60;x<=60;x+=10){
        const g=at(u,x)
        key.push(g.surface,Math.round(g.height-start))
      }
    }
    const name=h.club.name+' #'+hole.number
    assert.ok(!seen.has(key.join()),name+' repeats '+seen.get(key.join()))
    seen.set(key.join(),name)
    hole.terrain.release()
  }
  assert.equal(seen.size,1620)
})
