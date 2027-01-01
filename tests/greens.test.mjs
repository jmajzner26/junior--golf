import test from 'node:test'
import assert from 'node:assert/strict'
import { clubs,courseCard } from '../src/gameplay/venues.ts'
import { TourTerrain } from '../src/gameplay/courseTerrain.ts'
import { courses } from '../src/world/generator.ts'
import { slopes } from '../src/physics/green.ts'
import { atRest,simulate } from '../src/physics/shot.ts'
import { golfer } from '../src/engine/demo/fixture.ts'

test('every course has distinct greens, mixed fall lines and playable daily cups',()=>{
  const shapes=new Set()
  for(const club of [...clubs,...courses]){
    let left=0,right=0,up=0,down=0
    for(const h of club.holes??courseCard(club)){
      const terrain=h.terrain??new TourTerrain(h)
      const {x,z}=h.pin
      const {dx,dz}=slopes(terrain,h.pin)
      if(dx>.003)left++
      if(dx<-.003)right++
      if(dz>.003)up++
      if(dz<-.003)down++
      const pins=h.pins??[h.pin,{x:x-3,z:z+3},{x:x+3,z:z+2},{x:x+1,z:z-4}]
      const label=club.name+' #'+h.number
      for(const pin of pins){
        const g=slopes(terrain,pin)
        assert.equal(terrain.sample(pin.x,pin.z).surface,'green',label)
        assert.ok(Math.hypot(g.dx,g.dz)<.03,label)
      }
      const middle=terrain.sample(x,z).height
      const key=[[4,0],[-4,0],[0,5],[0,-5],[5,3],[-2,-6]].map(([a,b])=>
        Math.round(1000*(terrain.sample(x+a,z+b).height-middle))).join(',')
      assert.ok(!shapes.has(key),label)
      shapes.add(key)
    }
    assert.ok(Math.min(left,right,up,down)>=4,club.name+' '+[left,right,up,down])
  }
})

test('equal pace straight putts break both ways and severe shelves sit away from cups',()=>{
  const putter=golfer.clubs.find(c=>c.kind==='putter')
  for(const club of [clubs[0],clubs.find(c=>c.region==='alpine'),courses[3]]){
    let left=0,right=0,peak=0
    for(const h of club.holes??courseCard(club)){
      const terrain=h.terrain??new TourTerrain(h)
      const hole={...h,terrain}, {x,z}=h.pin
      const ball=atRest(hole,{x,z:z+4})
      const path=simulate(hole,ball,putter,{clubId:putter.id,bearing:0,power:4/putter.range},
        {wind:{x:0,z:0}},undefined,undefined,true)
      if(path.finish.x<x-.06)left++
      if(path.finish.x>x+.06)right++
      for(let a=-10;a<=10;a++)for(let b=-10;b<=10;b++){
        if(terrain.sample(x+a,z+b).surface!=='green')continue
        const g=slopes(terrain,{x:x+a,z:z+b})
        peak=Math.max(peak,Math.hypot(g.dx,g.dz))
      }
    }
    assert.ok(left>=4&&right>=4,club.name+' '+[left,right])
    assert.ok(peak>.05&&peak<.105,club.name+' '+peak)
  }
})

test('sampling before drawing never changes the vertex heights',()=>{
  const h=courseCard(clubs[1])[0]
  const early=new TourTerrain(h),drawn=new TourTerrain(h)
  const {x,z}=h.pin
  for(let s=Math.floor(-z)-3;s<=Math.floor(-z)+3;s++)drawn.vertices(s)
  for(const dz of [0,1.3,-.9,2,-1.8]){
    assert.deepEqual(early.sample(x,z+dz),drawn.sample(x,z+dz))
  }
})
