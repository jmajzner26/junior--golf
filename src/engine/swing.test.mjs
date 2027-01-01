// Run with node --experimental-strip-types --test src/engine/swing.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from './game.ts'
import { course, golfer } from './demo/fixture.ts'
import { impactGrade, meter, powerBand } from '../gameplay/swing.ts'
import { resolveStrike } from '../physics/strike.ts'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual+' != '+expected)

function match(player=golfer) {
  let time = 0
  const g = createGame(course,player,0,undefined,()=>time)
  const read = g.store.getState
  function click(at) {
    time = at
    return g.swingClick()
  }
  function draw(at) {
    time = at
    g.advance(1/60)
    return read().swing
  }
  function swing(power, offset=0) {
    assert.ok(click(time+500))
    assert.ok(click(time+read().swing.backswingMs*power/1.1))
    assert.ok(click(read().swing.impactAtMs+offset))
    g.advance(60)
    return read().lastShot
  }
  return {g,read,click,draw,swing}
}

test('power ranges and inclusive default impact windows',()=>{
  assert.deepEqual([0,.499,.5,.899,.9,1,1.001,1.049,1.05,1.1].map(powerBand),
    ['Partial','Partial','Controlled','Controlled','Full','Full','Aggressive','Aggressive','Maximum effort','Maximum effort'])
  const {windowsMs} = match().read().swing
  assert.deepEqual(windowsMs,{perfect:20,excellent:45,good:80,poor:125})
  for (const sign of [-1,1]) {
    assert.deepEqual([0,20,21,45,46,80,81,125,126].map(ms=>impactGrade(sign*ms,windowsMs)),
      ['Perfect','Perfect','Excellent','Excellent','Good','Good','Poor','Poor','Mishit'])
  }
})

test('clock, lock, reversal, overshoot and the 110% cap do not depend on playback speed',()=>{
  const {g,click,read,draw}=match()
  click(100)
  close(draw(100).cursor,0)
  close(draw(725).cursor,.55)
  close(draw(1350).cursor,1.1)
  close(draw(2400).cursor,1.1)
  assert.equal(read().strokes,0)
  click(2500)
  const {impactAtMs,downswingMs}=read().swing
  close(draw(impactAtMs-downswingMs/2).cursor,.55)
  close(draw(impactAtMs).cursor,0)
  assert.ok(draw(impactAtMs+35).cursor<0)
  click(impactAtMs+35.5)
  close(read().swing.strike.errorMs,35.5)
  close(read().shot.power,1.1)
  g.advance(60)
  assert.equal(read().swing.stage,'idle')
  close(read().lastShot.input.power,1.1)
})

test('three presses without any render frames produce a complete, deterministic shot',()=>{
  const a=match().swing(.88)
  const {g,draw,click,read}=match()
  click(500)
  for(let t=510;t<1500;t+=13) draw(t)
  click(1500)
  for(let t=1510;t<2232;t+=22) draw(t)
  click(2232)
  g.advance(60)
  assert.deepEqual(read().lastShot,a)
})

test('no duplicate advances, no setup changes mid-swing, one stroke and ordered animation events',()=>{
  const {g,click,read}=match()
  const log=[]
  for(const name of ['backswing','downswing','impact','shotStarted','followThrough','landed','shotEnded'])
    g.on(name,()=>log.push(name))
  assert.ok(click(0))
  assert.equal(click(0),false)
  assert.equal(click(59),false)
  assert.equal(g.hit(),false)
  assert.equal(g.configure({bearing:1}),false)
  assert.equal(g.setConditions({pressure:.9}),false)
  assert.ok(click(1100))
  assert.equal(click(1102),false)
  assert.equal(read().strokes,0)
  assert.ok(click(read().swing.impactAtMs))
  assert.equal(click(3300),false)
  assert.equal(g.cancelSwing(),false)
  g.advance(60)
  assert.equal(read().strokes,1)
  assert.deepEqual(log,['backswing','downswing','impact','shotStarted','followThrough','landed','shotEnded'])
})

test('cancel and restart never commit an unfinished swing',()=>{
  const {g,click,read}=match()
  click(100)
  assert.ok(g.cancelSwing())
  click(500)
  click(1700)
  assert.ok(g.cancelSwing())
  assert.deepEqual(read(),g.store.getInitialState())
  click(2222)
  g.restart()
  g.advance(60)
  assert.deepEqual(read(),g.store.getInitialState())
})

test('continuous face, speed and spin, mirrored early and late strikes for each hand',()=>{
  for(const [handedness,sign] of [['right',1],['left',-1]]) {
    const shot=ms=>match({...golfer,handedness}).swing(1,ms)
    const center=shot(0)
    assert.equal(center.strike.grade,'Perfect')
    assert.equal(center.strike.quality,1)
    close(center.end.position.x,0)
    for(const [dir,small,big,contact] of [[-1,'pull','hook','fat'],[1,'push','slice','thin']]) {
      const mild=shot(dir*40)
      const miss=shot(dir*110)
      const severe=shot(dir*175)
      assert.equal(mild.strike.shape,small)
      assert.equal(miss.strike.shape,big)
      assert.equal(severe.strike.contact,contact)
      for(const key of ['faceAngle','launchDirection','spinAxis']) {
        assert.equal(Math.sign(miss.strike[key]),dir*sign)
        assert.ok(Math.abs(mild.strike[key]) < Math.abs(miss.strike[key]))
      }
      assert.equal(Math.sign(miss.end.position.x),dir*sign)
      assert.ok(Math.abs(miss.end.position.x)>Math.abs(mild.end.position.x))
      assert.ok(center.carry>mild.carry && mild.carry>miss.carry && miss.carry>severe.carry)
      assert.ok(mild.strike.ballSpeed>miss.strike.ballSpeed)
      assert.ok(mild.strike.quality>miss.strike.quality)
      const edge=shot(dir*45).strike
      const other=shot(dir*45.001).strike
      assert.ok(Math.abs(edge.ballSpeed-other.ballSpeed)<.001)
      assert.notEqual(edge.faceAngle,other.faceAngle)
    }
  }
})

test('all requested difficulty inputs affect the impact window',()=>{
  const {read,g}=match()
  const s=read()
  const baseline=s.swing.windowsMs.perfect
  const window=(setup,power)=>meter({...s,...setup},power).windowsMs.perfect
  assert.ok(window({golfer:{...golfer,attributes:{...golfer.attributes,accuracy:45}}})<baseline)
  assert.ok(window({golfer:{...golfer,clubs:[{...golfer.clubs[0],length:1.2}]}})<baseline)
  assert.ok(window({ball:{...s.ball,surface:'sand'}})<baseline)
  assert.ok(window({weather:{wind:{x:-6,z:2},rain:.5}})<baseline)
  assert.ok(window({},1.1)<baseline && window({},.5)>baseline)
  for (const patch of [{pressure:1},{fatigue:1},{shotType:'pitch'}]) {
    assert.ok(g.setConditions({...s.conditions,...patch}))
    assert.ok(read().swing.windowsMs.perfect<baseline)
  }
  assert.equal(g.setConditions({fatigue:NaN}),false)
})

test('short putts use directional error and speed loss without aerial spin',()=>{
  const {g,read}=match()
  g.configure({clubId:'P'})
  const club=golfer.clubs.at(-1)
  const impact=ms=>resolveStrike(club,'green',0,'right',read().swing,ms)
  assert.equal(impact(150).spinAxis,0)
  assert.ok(impact(150).ballSpeed<impact(0).ballSpeed)
  assert.ok(impact(-100).launchDirection<0)
})

test('play a complete hole using nine distinct swing presses',()=>{
  const {swing,read,click}=match()
  for(let shot=1;shot<=3;shot++) {
    swing(read().shot.power)
    assert.equal(read().strokes,shot)
    assert.equal(read().lastShot.strike.grade,'Perfect')
  }
  assert.equal(read().phase,'complete')
  assert.equal(click(60000),false)
})
test('player can switch hands between swings and keep the selection on replay',()=>{
  const {g,read,click}=match()
  const original=read().golfer
  assert.ok(g.setHandedness('left'))
  click(0)
  assert.equal(g.setHandedness('right'),false)
  click(1050)
  click(read().swing.impactAtMs-95)
  assert.ok(read().swing.strike.faceAngle>0)
  assert.equal(g.setHandedness('right'),false)
  g.restart()
  assert.equal(read().golfer.handedness,'left')
  assert.ok(g.setHandedness('right'))
  assert.equal(original.handedness,undefined)
})

test('the meter holds at maximum until locked and late impact still requires a third press',()=>{
  const {g,read,click,draw}=match()
  click(100)
  draw(5000)
  click(5100)
  draw(10000)
  assert.equal(read().strokes,0)
  assert.equal(read().swing.stage,'downswing')
  click(10001)
  assert.equal(read().swing.strike.grade,'Mishit')
  assert.equal(read().strokes,1)
  g.advance(60)
  assert.ok(Number.isFinite(read().lastShot.distance))
})
