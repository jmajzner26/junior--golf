import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../engine/game.ts'
import {golfer,course} from '../engine/demo/fixture.ts'
import {advance,buy,commit,contact,enter,ended,graduation,hours,preset,start,toGolfer,withdraw} from './season.ts'
import {verbal,remaining,rules} from './recruiting.ts'
import {skills,annualBudget} from '../data/career.ts'

function fresh(overrides={}) {
  return start({first:'Jamie',last:'Cole',town:'Rye',state:'NY',age:14,graduation:2031,
    hand:'left',height:66,skin:1,shirt:0,handicap:18,archetype:'Closer',...overrides})
}
test('time, travel, expenses and refunds are bounded',()=>{
  const s=fresh()
  s.plan=preset('Intensive')
  assert.equal(hours(s.plan),24)
  enter(s,0)
  assert.equal(s.entered,null)
  s.plan=preset('Balanced')
  enter(s,0)
  enter(s,0)
  assert.equal(s.cash,4455)
  withdraw(s)
  withdraw(s)
  assert.equal(s.cash,4500)
  buy(s,0)
  assert.equal(s.cash,4500)
  s.progress={version:1,level:2,xp:0,available:3}
  buy(s,0)
  buy(s,0)
  assert.equal(s.cash,4200)
  s.plan.Rest=30
  advance(s)
  assert.equal(s.week,0)
  s.plan=preset('Clear')
  s.plan['Private lessons']=1
  advance(s)
  assert.equal(s.cash,4135)
})
test('a full career stays within bounds, records scores and ends at graduation',()=>{
  const s=fresh({age:12,graduation:2033})
  for(let w=0;w<graduation(s);w++){
    enter(s,0)
    if(w%4===0)contact(s,0)
    advance(s)
    assert.ok(skills.every(k=>s.ratings[k]>=1&&s.ratings[k]<=100))
    assert.ok(s.cash>=0 && s.gpa>=0 && s.gpa<=4)
    if(!(s.week%52))assert.equal(s.cash,annualBudget)
  }
  assert.ok(s.profile.height>66)
  assert.ok(ended(s))
  assert.equal(s.history.length,graduation(s))
  assert.ok(s.schools[0].offer)
  assert.equal(s.schools[3].offer,0)
  assert.ok(s.results.every((r,i,a)=>!i||r.week>a[i-1].week))
  advance(s)
  assert.equal(s.week,graduation(s))
})
test('regional play, academics and recruiting lead to a commitment',()=>{
  const s=fresh({age:16,graduation:2029,handicap:0})
  // Model a developed recruit separately from new career defaults.
  s.handicap=0
  for(const k of skills)s.ratings[k]+=29.7
  for(let w=0;w<100 && !s.schools[1].offer;w++){
    enter(s,2,s.week+1)
    enter(s,1)
    enter(s,0)
    contact(s,1)
    advance(s)
  }
  assert.ok(s.schools[1].offer)
  verbal(s,1)
  while(remaining(s)>rules(1).signing)advance(s)
  commit(s,1)
  assert.ok(ended(s))
  assert.equal(s.signed,1)
})
test('fatigue and recovery change status and skill gains diminish',()=>{
  const high=fresh(),low=fresh()
  high.ratings.Putting=94
  low.ratings.Putting=40
  advance(high)
  advance(low)
  assert.ok(high.ratings.Putting-94<low.ratings.Putting-40)
  low.plan=preset('Clear')
  low.plan.Gym=24
  for(let i=0;i<40&&!low.injury;i++)advance(low)
  assert.ok(low.injury)
  low.plan=preset('Recovery')
  advance(low)
  advance(low)
  assert.equal(low.injury,0)
  assert.ok(low.fatigue<70)
})
test('played finish counts once and player attributes reach the engine',()=>{
  const s=fresh()
  const before=toGolfer(s,golfer)
  s.progress={version:1,level:2,xp:0,available:3}
  buy(s,0)
  const after=toGolfer(s,golfer)
  assert.equal(after.clubs.length,14)
  assert.ok(after.clubs[0].range>before.clubs[0].range)
  const g=createGame(course,after)
  assert.equal(g.store.getState().golfer.handedness,'left')
  assert.equal(g.store.getState().golfer.attributes.putting,after.attributes.putting)
  enter(s,0)
  const alt=structuredClone(s)
  advance(s,3)
  advance(alt,6)
  assert.equal(alt.results[0].score-s.results[0].score,3)
  advance(s)
  assert.equal(s.results.length,1)
})


import { nextStage,trainToEvent,event } from './season.ts'
import { progress,upgradeSkill,qualification } from './progression.ts'
import { startEvent,step,skip,nameOf } from './circuit.ts'
import { layout } from '../data/fields.ts'
import { schedule } from '../data/career.ts'

function reachEvent(s){
  while(!schedule(s.week,s.stage).length){
    const week=s.week
    trainToEvent(s)
    assert.ok(s.week>week)
  }
}

test('fixed handicap, training XP and upgrade spending survive saves',()=>{
  const s=fresh({handicap:-5,archetype:'Magician'})
  assert.equal(s.handicap,18)
  assert.equal(s.profile.handicap,18)
  for(let i=0;i<5;i++)buy(s,i)
  assert.deepEqual(s.gear,[])
  for(let i=0;i<12;i++)advance(s)
  const copy=structuredClone(s)
  assert.equal(progress(copy).level,2)
  const before=copy.ratings.Wedges
  for(let i=0;i<4;i++)upgradeSkill(copy,'Wedges')
  assert.equal(copy.ratings.Wedges,before+3)
  assert.equal(progress(copy).available,0)
})
test('graduation, college cuts, Tour eligibility and four-round competition',()=>{
  const s=fresh()
  nextStage(s)
  assert.equal(s.stage,undefined)
  s.week=graduation(s)
  nextStage(s)
  assert.equal(s.stage,'College')
  nextStage(s)
  assert.equal(s.stage,'College')
  for(let i=0;i<8;i++){
    reachEvent(s)
    enter(s,5)
    startEvent(s,'Every shot')
    const l=s.tour.live
    assert.equal(l.spec.holes,54)
    for(let j=0;j<54;j++)step(s,l,2)
    skip(s,l,true)
    advance(s)
  }
  assert.ok(qualification(s).ready)
  nextStage(s)
  assert.equal(s.stage,'PGA Tour')
  reachEvent(s)
  enter(s,8)
  const t=event(s)
  assert.equal(layout(t,1).club.name,t.venue.name)
  startEvent(s,'Every shot')
  const l=s.tour.live
  assert.ok(l.field.some(c=>nameOf(s,c.id)==='Scottie Scheffler'))
  for(let i=0;i<72;i++)step(s,l,2)
  skip(s,l,true)
  advance(s)
  assert.equal(s.results.at(-1).holes,72)
  assert.equal(s.tour.archive.length,9)
})
