import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { golfer } from '../src/engine/demo/fixture.ts'
import { forecast } from '../src/graphics/camera.ts'
import { stance } from '../src/physics/stance.ts'

function round(grade=0,wind=0,handedness='right'){
  const terrain={sample:(x)=>({surface:'fairway',height:grade*x})}
  const hole={id:'hill',tee:{x:0,z:0},pin:{x:0,z:-350},terrain,number:1,length:350,par:4}
  let now=0
  const game=createGame({name:'Slope',id:'test',holes:[hole]},{...golfer,handedness},0,
    {wind:{x:wind,z:0},temperatureC:22},()=>now)
  const read=game.store.getState
  function hit(clicks=false){
    if(clicks){
      assert.ok(game.swingClick())
      now+=read().swing.backswingMs/1.1
      assert.ok(game.swingClick())
      now=read().swing.impactAtMs
      assert.ok(game.swingClick())
    }else assert.ok(game.hit(0))
    game.advance(60)
    return read().lastShot
  }
  return {game,read,hit}
}
test('manual wind removes drift from all previews while actual shots still drift',()=>{
  const calm=round(),windy=round(0,8),assisted=round(0,8)
  for(const r of [calm,windy,assisted]){
    r.game.setConditions({manualWind:r!==assisted})
    r.game.configure({clubId:'7I',bearing:0,power:1})
    r.game.targetDistance(140)
  }
  assert.deepEqual(forecast(windy.read()).arc,forecast(calm.read()).arc)
  assert.deepEqual(windy.read().estimate.landing,calm.read().estimate.landing)
  assert.equal(windy.read().shot.power,calm.read().shot.power)
  assert.ok(assisted.read().estimate.landing.x>1)
  const expected=assisted.read().estimate.landing
  assert.deepEqual(assisted.hit().landing,expected)
  assert.ok(windy.hit(true).landing.x>calm.hit(true).landing.x+1)
  assert.equal(windy.read().conditions.manualWind,true)
  windy.game.restart()
  assert.equal(windy.read().conditions.manualWind,true)
  assert.equal(windy.read().weather.wind.x,8)
})
test('below and above feet mirror across hands and affect both direct and timed shots',()=>{
  for(const hand of ['right','left'])for(const above of [true,false]){
    const grade=(above?1:-1)*(hand==='right'?1:-1)*.08
    const {game,hit,read}=round(grade,0,hand)
    game.setConditions({unevenLies:true})
    game.configure({clubId:'7I',bearing:0,power:1})
    const s=read()
    const club=s.golfer.clubs.find(c=>c.id==='7I')
    const hint=stance(s.hole.terrain,s.ball.position,0,hand,club)
    assert.equal(hint.above,above)
    assert.equal(hint.aim,grade>0?'right':'left')
    assert.ok(Math.abs(s.estimate.landing.x)<1e-5)
    const shot=hit(above)
    assert.ok(shot.landing.x*Math.sign(grade)<-1)
    assert.equal(read().conditions.unevenLies,true)
    game.restart()
    assert.equal(read().conditions.unevenLies,true)
    game.setConditions({unevenLies:false})
    game.configure({clubId:'7I',bearing:0,power:1})
    assert.ok(Math.abs(hit().landing.x)<1e-5)
  }
})
test('putts, tee boxes and flat lies receive no sidehill launch adjustment',()=>{
  for(const [surface,kind,grade] of [['green','putter',.05],['tee','wood',.08],['fairway','iron',0]]){
    const terrain={sample:x=>({surface,height:grade*x})}
    const result=stance(terrain,{x:0,z:0},0,'right',{kind,launch:.4})
    assert.ok(result.offset===0)
  }
})

test('carry controls target touchdown in still air and leave rollout to the player',()=>{
  for(const wind of [0,8]){
    const {game,read}=round(0,wind)
    game.setConditions({manualWind:true})
    game.configure({clubId:'7I',bearing:0,power:1})
    assert.ok(game.targetDistance(125,'carry'))
    const {estimate}=read()
    assert.ok(estimate.reachable)
    assert.ok(Math.abs(estimate.carry-125)<.2)
    assert.ok(estimate.total>estimate.carry+.5)
    assert.ok(Math.abs(estimate.landing.x)<.001)
    game.targetDistance(450,'carry')
    assert.equal(read().estimate.reachable,false)
    game.changeType('putt')
    game.targetDistance(3,'carry')
    assert.ok(Math.abs(read().estimate.total-3)<.05)
  }
})
