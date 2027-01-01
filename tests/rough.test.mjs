import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { golfer } from '../src/engine/demo/fixture.ts'
import { advancedBag } from '../src/gameplay/bag.ts'
import { clubs } from '../src/gameplay/venues.ts'
import { tourCourse } from '../src/gameplay/courseTerrain.ts'
import { forecast } from '../src/graphics/camera.ts'
import { atRest, simulate } from '../src/physics/shot.ts'
import { course } from '../src/world/course.ts'
import { courses } from '../src/world/generator.ts'

const calm={wind:{x:0,z:0}}
const bag=advancedBag()
function flat(lie,exposure){
  const ground={height:0,lie,exposure,surface:lie==='fairway'?'fairway':'rough'}
  return {id:'flat',number:1,par:4,length:350,tee:{x:0,z:0},pin:{x:0,z:-350},terrain:{sample:()=>ground}}
}

test('rough allows stock iron carry, lower-spin flyers and reduced wood carry',()=>{
  for(const club of [...bag,...advancedBag(40)]){
    if(club.kind==='putter')continue
    function shot(lie,exposure){
      const h=flat(lie,exposure)
      return simulate(h,atRest(h,h.tee),club,{clubId:club.id,power:1,bearing:0},calm).result
    }
    const stock=shot('fairway'),normal=shot('rough'),high=shot('rough',.9)
    assert.ok(shot('rough',.1).carry<normal.carry)
    assert.ok(shot('deepRough',.5).carry<normal.carry)
    if(club.kind==='wood'){
      assert.ok(normal.carry<stock.carry && normal.carry>stock.carry*.85)
      assert.ok(!high.strike.flyer && high.carry<=stock.carry)
    }else{
      assert.ok(Math.abs(normal.carry/stock.carry-1)<.025)
      assert.equal(shot('rough',.7).carry,stock.carry)
      assert.ok(high.strike.flyer && high.spinRate<stock.spinRate && high.carry>stock.carry)
    }
  }
})

function swing(lie,handedness,offset,exposure=.5){
  let now=0
  const game=createGame({id:'flat',name:'Flat',holes:[flat(lie,exposure)]},
    {...golfer,handedness,clubs:bag},0,calm,()=>now)
  const read=game.store.getState
  assert.ok(game.configure({clubId:'7I',bearing:0,power:1}))
  const state=read()
  const guide=forecast(state)
  assert.ok(game.swingClick())
  now+=read().swing.backswingMs/1.1
  assert.ok(game.swingClick())
  now=read().swing.impactAtMs+offset
  assert.ok(game.swingClick())
  game.advance(60)
  return {guide,estimate:state.estimate,result:read().lastShot}
}

test('rough widens the planner, the on-course ellipse and actual misses for both hands',()=>{
  for(const ms of [-35,35]){
    let previous
    for(const lie of ['fairway','firstCut','rough','deepRough']){
      const right=swing(lie,'right',ms),left=swing(lie,'left',ms)
      assert.ok(Math.abs(right.result.lateralMiss+left.result.lateralMiss)<1e-6)
      if(previous){
        for(const axis of ['lateral','longitudinal'])
          assert.ok(right.estimate.dispersion[axis]>previous.estimate.dispersion[axis])
        assert.ok(right.guide.width>previous.guide.width && right.guide.depth>previous.guide.depth)
        assert.ok(Math.abs(right.result.lateralMiss)>Math.abs(previous.result.lateralMiss))
      }
      previous=right
    }
  }
  const {estimate,result}=swing('rough','left',0,.91)
  assert.ok(result.strike.flyer)
  assert.ok(Math.abs(estimate.carry-result.carry)<1e-6)
})

test('quick play, featured and tour courses have repeatable buried and flyer lies',()=>{
  for(const c of [course,...courses,tourCourse(clubs[0])]){
    const {terrain}=c.holes[0]
    const exposures=[]
    for(let z=-30;z>=-100;z-=5)for(let x=-38;x<=38;x++){
      const g=terrain.sample(x,z)
      if(g.lie!=='rough')continue
      assert.equal(g.exposure,terrain.sample(x,z).exposure)
      exposures.push(g.exposure)
    }
    assert.ok(Math.min(...exposures)<.25 && Math.max(...exposures)>.75,c.name)
  }
})
