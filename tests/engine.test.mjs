import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { course, golfer, terrain } from '../src/engine/demo/fixture.ts'
import { display, distance, YARD, FOOT } from '../src/shared/units.ts'
import { atRest, simulate } from '../src/physics/shot.ts'

const game = () => createGame(course,golfer)
const hole = course.holes[0]
const putter = golfer.clubs.find(c=>c.kind==='putter')
const calm = {wind:{x:0,z:0}}
function putt(start,range,angle=0) {
  const ball=atRest(hole,{x:0,z:hole.pin.z+start})
  return simulate(hole,ball,putter,{clubId:putter.id,bearing:angle,power:range/putter.range},calm).result
}

test('world scale, scoring distance and terrain agree',()=>{
  assert.equal(display(distance(hole.tee,hole.pin)),'420 yd')
  assert.equal(display(5*FOOT),'5.0 ft')
  assert.equal(display(31*YARD),'31 yd')
  for (const [x,z,surface] of [[0,0,'tee'],[0,-250,'fairway'],[33,-51,'rough'],[-19,-78,'sand'],[0,hole.pin.z,'green'],[60,-100,'out']])
    assert.equal(terrain.sample(x,z).surface,surface)
})

test('full hole emits events exactly once in order, then locks and restarts',()=>{
  const g=game()
  const log=[]
  for(const key of ['shotStarted','landed','shotEnded','holeCompleted','restarted']) g.on(key,()=>log.push(key))
  for(const [i,surface] of ['fairway','green','green'].entries()){
    assert.ok(g.hit())
    assert.equal(g.hit(),false)
    assert.equal(g.configure({power:.1}),false)
    for(let j=0;j<1200&&g.store.getState().phase==='moving';j++) g.advance(1/60)
    assert.equal(g.store.getState().ball.surface,surface)
    assert.equal(g.store.getState().strokes,i+1)
  }
  assert.equal(g.store.getState().phase,'complete')
  assert.equal(g.hit(),false)
  assert.deepEqual(log,['shotStarted','landed','shotEnded','shotStarted','landed','shotEnded','shotStarted','shotEnded','holeCompleted'])
  g.restart()
  assert.equal(log.at(-1),'restarted')
  assert.deepEqual(g.store.getState(),g.store.getInitialState())
})

test('restart cancels a pending shot without completion events',()=>{
  const g=game()
  let ended=0
  const off=g.on('shotEnded',()=>ended++)
  g.hit()
  g.advance(.5)
  assert.ok(g.store.getState().ball.position.y>1)
  g.restart()
  g.advance(60)
  assert.equal(g.store.getState().strokes,0)
  off()
  g.hit()
  g.advance(60)
  assert.equal(ended,0)
})

test('shot result independent of display frame rate',()=>{
  function drive(dt) {
    const g=game()
    g.hit()
    for(let i=0;i<2000&&g.store.getState().phase==='moving';i++) g.advance(dt)
    return g.store.getState().lastShot
  }
  assert.deepEqual(drive(1/90),drive(60))
  assert.ok(Math.abs(drive(60).carry/YARD-280)<1)
})

test('cup accepts a slow centered putt, rejects fast, short and off-line balls',()=>{
  assert.equal(putt(5,5.1).holed,true)
  assert.equal(putt(.05,.19).holed,true)
  assert.equal(putt(5,10).holed,false)
  assert.equal(putt(5,4).holed,false)
  assert.equal(putt(5,5.1,.03).holed,false)
  assert.ok(putt(5,10).end.position.z<hole.pin.z)
})

test('mis-aimed putt can be recovered for par',()=>{
  const g=game()
  for(let i=0;i<2;i++){g.hit();g.advance(60)}
  g.configure({bearing:g.store.getState().shot.bearing+.04})
  g.hit()
  g.advance(60)
  assert.equal(g.store.getState().phase,'ready')
  g.hit()
  g.advance(60)
  assert.equal(g.store.getState().phase,'complete')
  assert.equal(g.store.getState().strokes,4)
})

test('invalid inputs are refused, power clamps and out of bounds costs stroke and distance',()=>{
  const g=game()
  assert.equal(g.configure({power:NaN}),false)
  assert.equal(g.configure({clubId:'missing'}),false)
  g.configure({power:2,bearing:Math.PI/2})
  assert.equal(g.store.getState().shot.power,1.1)
  g.hit()
  g.advance(60)
  const s=g.store.getState()
  assert.equal(s.strokes,2)
  assert.equal(s.lastShot.penalty,1)
  assert.deepEqual(s.ball,atRest(hole,hole.tee))
})

test('terrain heights, wind, club and power affect shots',()=>{
  const elevated={...hole,terrain:{sample:(x,z)=>({...terrain.sample(x,z),height:5})}}
  const ball=atRest(elevated,hole.tee)
  const fire=(club,power,weather=calm)=>simulate(elevated,ball,club,{clubId:club.id,bearing:0,power},weather).result
  const driver=golfer.clubs[0]
  assert.ok(fire(driver,1).distance>fire(driver,.5).distance)
  assert.ok(fire(driver,1).distance>fire(golfer.clubs[2],1).distance)
  assert.ok(fire(driver,1,{wind:{x:3,z:0}}).end.position.x>0)
  assert.equal(fire(driver,1).end.position.y,ball.position.y)
})
