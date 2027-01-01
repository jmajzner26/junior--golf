import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,cancelBooking,date,enter,event,hours,start,trainToEvent,withdraw} from './season.ts'
import {applyPlan,changeDay,dayAt,previewWeek,scheduleChange,weekPlan} from './weekPlan.ts'
import {activities,limit} from '../data/career.ts'
import {upgrade} from './storage.ts'

const fresh=()=>start({first:'Jamie',last:'Cole',town:'Rye',state:'NY',age:14,graduation:2031,
  hand:'left',height:66,skin:1,shirt:0,handicap:18,archetype:'Closer'})
function check(s) {
  const days=weekPlan(s)
  assert.equal(days.length,7)
  for(const k of activities)assert.equal(days.reduce((n,d)=>n+d[k],0),s.plan[k],k)
}
test('calendar dates use the same UTC season anchor as tournament dates',()=>{
  for(const w of [0,1,51,52,103,104,208,311]){
    assert.equal(dayAt(w).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}),date(w))
    assert.equal(dayAt(w,6)-dayAt(w),6*86400000)
  }
})
test('legacy plans are projected without changing the save and edits persist through reload',()=>{
  const s=fresh(),before=structuredClone(s.plan)
  check(s)
  assert.deepEqual(s.plan,before)
  assert.equal(s.practiceDays,undefined)
  const n=weekPlan(s)[2].Putting
  changeDay(s,2,'Putting',1)
  const saved=upgrade(structuredClone({season:s,version:3,id:1,updated:42})).season
  check(saved)
  assert.equal(weekPlan(saved)[2].Putting,n+1)
  advance(saved)
  assert.equal(saved.history[0].plan.Putting,before.Putting+1)
  assert.equal(weekPlan(saved)[2].Putting,n+1)
})
test('edits and presets respect recruiting, locked tournament travel and the 24 hour limit',()=>{
  const s=fresh()
  s.recruiting.hours=1
  applyPlan(s,'Intensive')
  assert.ok(hours(s.plan)<limit)
  enter(s,0)
  const travel=event(s).travel
  applyPlan(s,'Clear')
  changeDay(s,6,'Tournament travel',-1)
  assert.equal(s.plan['Tournament travel'],travel)
  for(let i=0;i<30;i++)changeDay(s,1,'Putting',1)
  assert.equal(hours(s.plan)+s.recruiting.hours,limit)
  withdraw(s)
  check(s)
  assert.equal(weekPlan(s)[6]['Tournament travel'],0)
})
test('dated changes start on the selected week, survive reload, and stop automatic training',()=>{
  const s=fresh(),baseline=structuredClone(s.plan)
  scheduleChange(s,2,d=>{applyPlan(d,'Clear');changeDay(d,4,'Putting',1)})
  scheduleChange(s,4,d=>applyPlan(d,'Recovery'))
  assert.deepEqual(s.plan,baseline)
  assert.equal(previewWeek(s,1).plan.Putting,baseline.Putting)
  assert.equal(weekPlan(previewWeek(s,3))[4].Putting,1)
  assert.equal(previewWeek(s,4).plan.Rest,8)
  const loaded=upgrade(structuredClone({season:s,version:3,id:2,updated:12})).season
  advance(loaded)
  trainToEvent(loaded)
  assert.equal(loaded.week,2)
  assert.equal(hours(loaded.plan),1)
  assert.equal(weekPlan(loaded)[4].Putting,1)
  assert.equal(loaded.practiceQueue[2],undefined)
  assert.ok(loaded.practiceQueue[4])
})
test('cancelled travel never leaks into a future practice week',()=>{
  const s=fresh()
  enter(s,0,3)
  assert.ok(previewWeek(s,3).plan['Tournament travel']>0)
  scheduleChange(s,3,d=>applyPlan(d,'Balanced'))
  cancelBooking(s,3)
  assert.equal(previewWeek(s,3).plan['Tournament travel'],0)
  for(let i=0;i<3;i++)advance(s)
  check(s)
  assert.equal(s.plan['Tournament travel'],0)
})
