import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, enter, start, cancelBooking, entryError, checkIn } from './season.ts'
import { board, credits, entryRoute, findSpec, isOver, manual, modes, position, rankings,
  scopes, skip, startEvent, step, waitPosition } from './circuit.ts'
import { layout, venue, weather } from '../data/fields.ts'
import { schedule } from '../data/career.ts'
import { createGame } from '../engine/game.ts'
import { course, golfer } from '../engine/demo/fixture.ts'
import { upgrade } from './storage.ts'
import { YARD } from '../shared/units.ts'

const fresh=()=>start({first:'Sam',last:'Gray',town:'Rye',state:'NY',age:14,graduation:2031,
  hand:'left',height:66,skin:1,shirt:0,family:'Comfortable',handicap:5,strength:'Putting',weakness:'Bunker play',potential:96})

test('1,000 distinct profiles, rolling ranks, annual development and archive',()=>{
  const s=fresh(),p=s.tour.players
  assert.equal(new Set(p.map(x=>x.first+' '+x.last)).size,1000)
  assert.ok(p.every(x=>x.history.length && x.preferences.length===2 && x.town && Object.keys(x.ratings).length===12))
  assert.equal(rankings(s,'Amateur world').length,1001)
  for(const scope of scopes){
    const rows=rankings(s,scope)
    assert.ok(rows.some(x=>x.me))
    assert.ok(rows.every((r,i)=>!i||r.points<=rows[i-1].points))
  }
  const was=p[0].ratings.Putting
  for(let i=0;i<52;i++)advance(s)
  assert.ok(p[0].ratings.Putting>was)
  assert.ok(p.some(x=>x.graduated&&x.commitment))
  assert.ok(p.some(x=>x.id>1000 && x.age===12))
  assert.ok(p.every(x=>new Set(x.history.map(r=>r.week)).size===x.history.length))
})

test('nine levels, five formats and matching course data',()=>{
  const events=Array.from({length:52},(_,i)=>schedule(i)).flat()
  assert.equal(new Set(events.map(t=>t.id)).size,9)
  assert.deepEqual([...new Set(events.map(t=>t.holes))].sort((a,b)=>a-b),[9,18,36,54,72])
  for(const t of events)for(let i=0;i<t.holes;i++){
    const h=venue(course,t,i).holes[0]
    assert.equal(Math.round(h.length/YARD),layout(t,i).yards)
    assert.ok(['fairway','tee'].includes(h.terrain.sample(h.tee.x,h.tee.z).surface))
    assert.equal(h.terrain.sample(h.pin.x,h.pin.z).surface,'green')
  }
  for(const [w,tier] of [[3,0],[0,1],[0,2],[6,5],[27,7]]){
    const s=fresh()
    s.week=w;s.entered=tier
    startEvent(s,'Every shot')
    const l=s.tour.live
    const ids=l.groups.flat()
    assert.equal(new Set(ids).size,l.field.length)
    assert.ok(ids.includes(0))
    assert.notDeepEqual(weather(l.spec,0),weather(l.spec,6))
    skip(s,l,true)
    assert.equal(l.through,l.spec.holes)
    assert.ok(isOver(l))
    assert.equal(board(l)[0].id,l.winner)
    assert.equal(l.field.filter(c=>position(l,c)===1).length,1)
    if(l.spec.holes>=36){
      assert.ok(l.cutAt>0)
      for(const c of l.field)assert.equal(c.cut,c.holes.slice(0,l.spec.holes>=54?36:18).reduce((x,y)=>x+y,0)>l.cutAt)
    }
  }
})

test('manual hole is scored by the engine and resumed tournament publishes once',()=>{
  const s=fresh()
  enter(s,0)
  startEvent(s,'Selected holes',[2,18])
  const live=s.tour.live
  skip(s,live)
  assert.equal(live.through,1)
  const g=createGame(venue(course,live.spec,1),golfer,0,weather(live.spec,1))
  const off=g.on('holeCompleted',r=>step(s,live,r.strokes))
  for(let k=0;k<12 && g.store.getState().phase!=='complete';k++){
    g.hit();g.advance(100)
  }
  off()
  assert.equal(live.through,2)
  assert.equal(live.field.find(c=>!c.id).holes[1],g.store.getState().strokes)
  const resumed=structuredClone(s)
  skip(resumed,resumed.tour.live)
  assert.equal(resumed.tour.live.through,17)
  step(resumed,resumed.tour.live,4)
  skip(resumed,resumed.tour.live,true)
  skip(s,live);step(s,live,4);skip(s,live,true)
  assert.deepEqual(resumed.tour.live,live)
  advance(resumed)
  advance(resumed)
  assert.equal(resumed.results.length,1)
  assert.equal(resumed.results[0].strokes,live.field.find(c=>!c.id).total)
  assert.equal(Object.keys(resumed.tour.rivals).length,live.field.length-1)
  assert.ok(Object.keys(resumed.tour.records).length)
})

test('mode boundaries, exemptions, invitations, waitlist resolution and expiry',()=>{
  const s=fresh()
  s.entered=2
  startEvent(s,modes[0])
  const l=s.tour.live
  assert.ok(manual(l))
  l.mode='Final round'
  assert.ok(!manual(l))
  l.through=18
  assert.ok(manual(l))
  l.mode='Important moments';l.through=17
  assert.ok(manual(l))
  const c=credits([{tier:4,week:0,stars:5,points:100,place:3}],5)
  assert.equal(entryRoute(c,findSpec(27,7)),'Qualified')
  assert.equal(entryRoute({...c,stars:10},findSpec(12,6)),'Invited')
  assert.equal(entryRoute({...c,exempt:8},findSpec(45,8)),'Winner exemption')
  assert.equal(credits([{tier:4,week:0,stars:5,points:100,place:3}],53).stars,0)
  const d=fresh(),fee=d.cash
  enter(d,0,3)
  assert.ok(d.cash<fee)
  cancelBooking(d,3)
  assert.equal(d.cash,fee)
  d.week=6
  assert.equal(entryError(d,5),'Registration closed')
  d.week=0
  const q=Array.from({length:104},(_,i)=>findSpec(i,4)).find(t=>t&&waitPosition(d,t))
  enter(d,4,q.week)
  assert.ok(d.tour.pending[0].wait>0)
  d.week=q.week
  checkIn(d)
  assert.equal(d.tour.pending.length,0)
  assert.ok(d.entered===4||d.cash===fee)
})

test('sudden death breaks ties without changing regulation totals',()=>{
  const s=fresh()
  enter(s,0);startEvent(s,'Every shot')
  const l=s.tour.live
  l.field=l.field.slice(0,2)
  l.through=18;l.playoff=l.field.map(c=>c.id)
  l.field.forEach(c=>{c.total=72;c.holes=Array(18).fill(4)})
  skip(s,l,true)
  assert.ok(l.playoffHole>=1)
  assert.equal(l.field.filter(c=>position(l,c)===1).length,1)
  assert.ok(l.field.every(c=>c.total===72))
})

test('old slots keep previous results and get a working tour',()=>{
  const s=fresh()
  delete s.tour
  s.results.push({week:0,tier:2,place:1,score:71})
  const upgraded=upgrade({id:2,version:1,season:s,updated:20})
  assert.equal(upgraded.version,3)
  assert.equal(upgraded.season.results[0].strokes,71)
  assert.equal(upgraded.season.tour.players.length,1000)
})

