import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { course, golfer } from '../src/engine/demo/fixture.ts'
import { practiceCourse } from '../src/engine/demo/drills.ts'
import { shotTypes } from '../src/gameplay/planning.ts'
import { atRest, simulate, CUP } from '../src/physics/shot.ts'
import { FOOT, DEG, distance } from '../src/shared/units.ts'

const calm={wind:{x:0,z:0}}
const hole=course.holes[0]
const putter=golfer.clubs.find(c=>c.kind==='putter')
const near=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)

function round(layout=course,handedness='right') {
  let now=0
  const g=createGame(layout,{...golfer,handedness},0,calm,()=>now)
  const state=g.store.getState
  function play(error=0) {
    const {shot,swing}=state()
    now+=500
    assert.ok(g.swingClick())
    assert.equal(g.changeType('chip'),false)
    now+=swing.backswingMs*shot.power/1.10
    assert.ok(g.swingClick())
    assert.equal(g.targetDistance(2),false)
    now=state().swing.impactAtMs+error
    assert.ok(g.swingClick())
    assert.equal(state().phase,'moving')
    g.advance(60)
    return state().lastShot
  }
  return {g,state,play}
}

for(const hand of ['left','right']) {
  test(hand+' handed tee to cup with three clicks per stroke',()=>{
    const {g,state,play}=round(course,hand)
    const events=[]
    g.on('holeCompleted',e=>events.push(e.strokes))
    for(const expected of ['normal','normal','putt']) {
      const {estimate,swing}=state()
      assert.equal(swing.shotType,expected)
      assert.equal(swing.backswingMs,expected==='putt'?1500:1250)
      const result=play()
      near(result.carry,estimate.carry)
      if(!result.holed) near(result.distance,estimate.total)
      assert.equal(result.strike.grade,'Perfect')
    }
    assert.equal(state().phase,'complete')
    assert.deepEqual(events,[3])
    assert.equal(g.swingClick(),false)
    g.restart()
    assert.equal(state().strokes,0)
  })

  test(hand+' handed selection and delivery of all nine shots',()=>{
    const {g,state}=round(course,hand)
    const outcomes=[]
    for(const type of shotTypes) {
      const {shot,estimate,swing}=state()
      assert.equal(type,swing.shotType)
      assert.equal(shot.hand,hand)
      assert.ok(estimate.dispersion.lateral>0 && estimate.dispersion.longitudinal>0)
      near(shot.power,estimate.requiredPower)
      const {play,g:other}=round(course,hand)
      assert.ok(other.changeType(type))
      const result=play()
      outcomes.push(result.launchAngle)
      near(result.carry,estimate.carry)
      assert.ok(Number.isFinite(result.distance))
      assert.ok(g.cycleShot())
    }
    assert.equal(state().swing.shotType,'normal')
    assert.ok(outcomes[2]<outcomes[1] && outcomes[1]<outcomes[3] && outcomes[3]<outcomes[0])
    assert.ok(outcomes[4]<outcomes[5] && outcomes[5]<outcomes[6])
    assert.equal(outcomes[8],0)
  })
}

test('intent shapes flight symmetrically and resets to stock',()=>{
  const flat={...course,holes:[{...hole,terrain:{sample:()=>({height:0,surface:'fairway'})}}]}
  const {g,state}=round(flat)
  for(const shape of [-1,1]) {
    g.configure({shape})
    const right=state().estimate.landing.x
    assert.ok(right*shape>5)
    g.setHandedness('left')
    near(state().estimate.landing.x,-right)
    g.setHandedness('right')
  }
  g.configure({bearing:DEG,trajectory:2,backspin:-2})
  assert.equal(state().shot.trajectory,1)
  assert.equal(state().shot.backspin,-1)
  g.resetAim()
  for(const key of ['shape','trajectory','backspin','bearing']) near(state().shot[key],0)
  function intent(n) {
    const {g,play}=round(flat)
    g.configure({trajectory:n,backspin:n})
    return play()
  }
  const low=intent(-1), high=intent(1)
  assert.ok(high.launchAngle>low.launchAngle && high.apex>low.apex && high.spinRate>low.spinRate)
})

test('target solving preserves the chosen scale through aim and launch',()=>{
  const {g,state}=round(practiceCourse('short'))
  g.targetDistance(7)
  const {estimate,shot}=state()
  assert.ok(estimate.reachable)
  near(estimate.total,7,.01)
  g.configure({bearing:10*DEG})
  near(state().shot.puttRange,shot.puttRange)
  g.hit()
  g.advance(60)
  near(state().lastShot.distance,estimate.total)
  g.targetDistance(100)
  assert.equal(state().estimate.reachable,false)
})

test('putting pace adjusts to local slope and the grid reports the downhill vector',()=>{
  const up=round(practiceCourse('uphill')),down=round(practiceCourse('downhill'))
  assert.ok(up.state().shot.power>down.state().shot.power)
  const grid=up.g.greenGrid(undefined,2,1)
  assert.equal(grid.length,25)
  near(grid[12].slopePercent,2.5)
  near(grid[12].downhill.z,1)
  near(down.g.readGreen(down.state().ball.position).downhill.z,-1)
  assert.throws(()=>up.g.greenGrid(undefined,8,0),RangeError)
  assert.ok(up.play().holed && down.play().holed)
})

test('double break bends in both directions and rolls through changing gradients',()=>{
  const {hole,ball,shot}=round(practiceCourse('double')).state()
  const {frames}=simulate(hole,ball,putter,shot,calm)
  assert.ok(frames.some(f=>f.velocity.x>.08))
  assert.ok(frames.some(f=>f.velocity.x<-.08))
  assert.ok(Math.max(...frames.map(f=>f.position.x))>.1)
})

test('green speed controls rolling distance and adjusts the suggested power',()=>{
  const green={...hole,terrain:{sample:()=>({surface:'green',height:0})}}
  for(let stimp=8;stimp<=14;stimp++) {
    const {result}=simulate(green,atRest(green,hole.tee),putter,
      {clubId:putter.id,power:.2,bearing:0,stimp},calm)
    near(result.distance,.2*putter.range*stimp/10,.02)
    assert.ok(result.duration<15)
  }
  const {g,state}=round(practiceCourse('uphill'))
  g.setPutting({stimp:5})
  assert.equal(state().putting.stimp,8)
  const power=state().shot.power
  g.setPutting({stimp:20})
  assert.equal(state().putting.stimp,14)
  assert.ok(state().shot.power<power)
})

test('putter timing opens and closes the face, mirrored for lefties',()=>{
  function putt(hand,ms) {
    return round(practiceCourse('uphill'),hand).play(ms)
  }
  const late=putt('left',95), early=putt('left',-95)
  near(late.strike.faceAngle,-early.strike.faceAngle)
  near(late.strike.faceAngle,-putt('right',95).strike.faceAngle)
  assert.ok(late.lateralMiss<-.05 && early.lateralMiss>.05)
  assert.equal(late.holed,false)
})

test('fringe slows putts, and a perfect paced fringe stroke can finish',()=>{
  const {state,play}=round(practiceCourse('fringe'))
  const {hole,ball,shot,estimate}=state()
  assert.equal(ball.surface,'fringe')
  const flat={...hole,terrain:{sample:()=>({height:0,surface:'green'})}}
  const pure=simulate(flat,atRest(flat,hole.tee),putter,{...shot,bearing:Math.PI},calm)
  assert.ok(pure.result.distance>estimate.total)
  assert.ok(play().holed)
})

test('4.25 inch cup distinguishes edge catches, lip-outs, rollovers and misses',()=>{
  near(2*CUP/.0254,4.25,1e-9)
  for(const [x,extra,outcome,holed] of [
    [0,.2,'center',true],[.04,.2,'edgeCatch',true],[.04,1.5,'lipOut',false],
    [0,3,'rollOver',false],[.06,.2,undefined,false]]) {
    const ball=atRest(hole,{x,z:hole.pin.z+3})
    const {result}=simulate(hole,ball,putter,{clubId:putter.id,bearing:0,power:(3+extra)/putter.range},calm)
    assert.equal(result.cupOutcome,outcome)
    assert.equal(result.holed,holed)
    if(holed) near(distance(hole.pin,result.end.position),0)
    else assert.ok(distance(hole.pin,result.end.position)>CUP)
  }
})

test('tap-ins default off, count one stroke and never fire from outside two feet',()=>{
  const {state,g}=round(practiceCourse('short'))
  assert.equal(state().putting.autoTapIn,false)
  assert.ok(distance(state().ball.position,hole.pin)<2*FOOT)
  g.setPutting({autoTapIn:true})
  g.advance(60)
  assert.equal(state().phase,'complete')
  assert.equal(state().strokes,1)
  assert.equal(state().lastShot.tapIn,true)
  const long=round(practiceCourse('downhill'))
  long.g.setPutting({autoTapIn:true})
  assert.equal(long.state().strokes,0)
})

test('a putt finishing just short gets exactly one automatic follow-up stroke',()=>{
  const {g,state}=round(practiceCourse('uphill'))
  const completed=[]
  g.on('holeCompleted',e=>completed.push(e.strokes))
  g.setPutting({autoTapIn:true})
  g.targetDistance(23*FOOT)
  g.hit()
  g.advance(60)
  assert.equal(state().phase,'moving')
  assert.equal(state().strokes,2)
  g.advance(60)
  assert.deepEqual(completed,[2])
  assert.equal(state().lastShot.tapIn,true)
})

test('greenside sand selects an explosion and clears the bunker for either hand',()=>{
  const bunker={...course,holes:[{...hole,tee:{x:-13,z:hole.pin.z+10}}]}
  for(const hand of ['left','right']) {
    const {play,state}=round(bunker,hand)
    assert.equal(state().ball.surface,'sand')
    assert.equal(state().shot.type,'explosion')
    const {carry,launchAngle,end}=play()
    assert.ok(carry>6 && launchAngle>45*DEG)
    assert.equal(end.surface,'green')
  }
})
