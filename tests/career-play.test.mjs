import test from 'node:test'
import assert from 'node:assert/strict'
import { start,buy,enter,advance,toGolfer,weekError,previewGolfer,overall,speed,practiceShot,graduation } from '../src/career/season.ts'
import { manual,step,startEvent,nextIndex,pressure,rankings,isOver } from '../src/career/circuit.ts'
import { readCareers,upgrade } from '../src/career/storage.ts'
import { venue,weather } from '../src/data/fields.ts'
import { createGame } from '../src/engine/game.ts'
import { course,golfer } from '../src/engine/demo/fixture.ts'
import { distance,bearing } from '../src/shared/units.ts'

import { drivingRange } from '../src/gameplay/courseTerrain.ts'
import { outreach } from '../src/career/recruiting.ts'
import { schools,windows } from '../src/data/colleges.ts'
import { spine } from '../src/gameplay/venues.ts'

// Aim using only the same forecast and terrain that are available in play.
function aim(g,state){
  const {ball,hole,shot,golfer}=state(),p=ball.position,h=hole.terrain.design
  const d=distance(p,hole.pin)
  const driver=golfer.clubs[0]
  if(d<driver.range*1.1 || hole.par===3){
    const a=bearing(p,hole.pin)
    for(let j=0;j<4;j++){
      g.targetDistance(d+.15)
      const end=state().estimate.finish
      const miss=a-bearing(p,end)
      if(distance(end,hole.pin)<Math.max(.25,d*.07))return
      if(distance(end,p)<d*.5)break
      g.configure({bearing:state().shot.bearing+Math.atan2(Math.sin(miss),Math.cos(miss))})
    }
    if(d<30)return
  }
  const u=-p.z/h.run
  for(let delta=Math.min(driver.range*.96,(1-u)*h.run*.88);delta>10;delta-=12){
    const t=u+delta/h.run
    for(const x of [0,-10,10]){
      const target={x:spine(h,t)+x,z:-t*h.run}
      const len=distance(p,target)
      if(len>driver.range*1.04 || hole.terrain.sample(target.x,target.z).surface!=='fairway')continue
      const club=golfer.clubs.filter(c=>c.kind!=='putter'&&c.range>=len*.94).at(-1)??driver
      g.configure({bearing:bearing(p,target),clubId:club.id,type:'normal',power:1})
      g.targetDistance(len)
      const q=state().estimate.finish
      if(distance(q,target)<14 && hole.terrain.sample(q.x,q.z).surface==='fairway')return
    }
  }
  g.configure(shot)
}
function player(hand){
  return start({first:'Sam',last:'Gray',town:'Rye',state:'NY',age:13,graduation:2032,
    hand,height:66,skin:1,shirt:0,family:'Comfortable',handicap:0,strength:'Driving distance',weakness:'Bunker play',potential:95})
}
function roundGame(s,layout,conditions){
  let now=0
  const g=createGame(layout,toGolfer(s,golfer),0,conditions,()=>now)
  g.setConditions({fatigue:s.fatigue/100,pressure:s.tour.live?pressure(s.tour.live):0})
  const state=g.store.getState
  function strike(){
    const {shot,swing}=state()
    now+=500
    assert.ok(g.swingClick())
    now+=Math.max(70,swing.backswingMs*shot.power/1.1)
    assert.ok(g.swingClick())
    now=state().swing.impactAtMs
    assert.ok(g.swingClick())
    assert.equal(state().phase,'moving')
    g.advance(90)
    assert.notEqual(state().phase,'moving')
    return state().lastShot
  }
  return {g,state,strike}
}

function range(s){
  const {state,g,strike}=roundGame(s,drivingRange(),{wind:{x:0,z:0}})
  let completions=0,shots=0
  g.on('holeCompleted',()=>completions++)
  g.on('shotEnded',r=>{practiceShot(s,r);shots++})
  const confidence=s.confidence
  for(const club of state().golfer.clubs){
    assert.ok(g.configure({clubId:club.id,power:1}))
    const r=strike()
    assert.equal(r.input.clubId,club.id)
    assert.equal(r.input.hand,s.profile.hand)
    assert.ok(Number.isFinite(r.apex)&&r.distance>0)
    assert.equal(r.penalty,0)
    assert.equal(state().shot.clubId,club.id)
    assert.equal(state().phase,'ready')
    assert.equal(distance(state().ball.position,state().hole.tee),0)
    assert.equal(g.dropOptions().length,0)
    if(shots===1){
      practiceShot(s,r)
      practiceShot(s,{...r,input:{...r.input,clubId:'3W'},landing:{x:25,z:-100}})
      assert.equal(s.rangeClubs.length,1)
    }
  }
  assert.equal(shots,14)
  assert.equal(completions,0)
  assert.equal(s.rangeClubs.length,3)
  assert.equal(s.confidence,confidence+2)
}
test('protect newer and incomplete slots without losing readable careers',()=>{
  const slot={id:1,version:3,updated:1,season:player('left')}
  const loaded=readCareers([slot,{...slot,id:2,version:4},{...slot,id:3,season:{}},
    {...slot,id:4,season:{...slot.season,ratings:null}}])
  assert.deepEqual(loaded,{saved:[slot],reserved:[2,3,4]})
})

for(const hand of ['left','right'])test(hand+' junior plays every shot, posts a score and reloads',()=>{
  const s=player(hand)
  assert.deepEqual(previewGolfer(s.profile),{overall:overall(s),speed:speed(s)})
  range(s)
  const program=schools.findIndex(p=>p.division==='Division I')
  outreach(s,program,'Introduction')
  const startingCash=s.cash
  buy(s,0)
  assert.ok(s.cash<startingCash)
  enter(s,0)
  startEvent(s,'Every shot')
  const l=s.tour.live
  const prior=rankings(s).findIndex(c=>c.id===0)
  const scores=[]
  assert.equal(l.spec.holes,18)
  while(manual(l)){
    const i=nextIndex(l)
    const {g,state,strike}=roundGame(s,venue(course,l.spec,i),weather(l.spec,i))
    const {hole,golfer}=state()
    assert.equal(golfer.handedness,hand)
    let strokes=0
    g.on('holeCompleted',event=>{
      scores.push(event.strokes)
      step(s,l,event.strokes)
    })
    if(!i){
      const q=state().estimate.finish
      assert.equal(hole.terrain.sample(q.x,q.z).surface,'fairway','recommended opening shot should avoid water')
      g.configure({bearing:Math.PI,power:1})
      const ob=strike()
      assert.equal(ob.penalty,1)
      assert.equal(distance(state().ball.position,hole.tee),0)
      strokes=2
    }
    while(state().phase==='ready'){
      assert.ok(strokes<16,'stuck on hole '+(i+1))
      aim(g,state)
      const r=strike()
      strokes+=1+r.penalty
      assert.equal(state().strokes,strokes)
    }
    assert.equal(scores.at(-1),strokes)
    assert.ok(i<25)
  }
  assert.ok(isOver(l))
  assert.equal(l.through,18)
  assert.deepEqual(l.field.find(c=>c.id===0).holes,scores.slice(0,18))
  assert.ok(!weekError(s))
  advance(s)
  assert.ok(rankings(s).findIndex(c=>c.id===0)<prior)
  assert.ok(!s.rangeClubs)
  assert.ok(s.schools[program].interest>0)
  assert.ok(!s.schools[program].replied)
  assert.equal(s.week,1)
  assert.equal(s.results[0].strokes,scores.slice(0,18).reduce((sum,n)=>sum+n,0))
  const slot={id:1,version:3,updated:1,season:s}
  const loaded=upgrade(structuredClone(slot))
  assert.deepEqual(loaded,slot)
  const junior=loaded.season
  const eligible=graduation(junior)-windows[schools[program].division].contact
  for(let week=junior.week;week<=eligible;week++){
    assert.equal(junior.week,week)
    assert.ok(!junior.schools[program].replied)
    advance(junior)
  }
  assert.ok(junior.schools[program].replied)
})
