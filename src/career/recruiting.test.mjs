import { test } from 'node:test'
import assert from 'node:assert/strict'
import { schools,divisions,windows } from '../data/colleges.ts'
import { start,graduation,preset,advance } from './season.ts'
import { pressure } from './circuit.ts'
import { upgrade } from './storage.ts'
import { blocked,evaluate,evaluateWeek,observers,outreach,placeRecruit,release,room,saveResume,
  sign,verbal,target } from './recruiting.ts'

function candidate(left=70){
  const s=start({first:'Morgan',last:'Lee',state:'NY',town:'Rye',age:16,graduation:2029,
    hand:'left',height:68,skin:0,shirt:1,family:'Comfortable',handicap:0,
    strength:'Putting',weakness:'Bunker play',potential:94})
  s.week=graduation(s)-left
  s.gpa=4
  s.results=Array.from({length:8},(_,i)=>({week:s.week-8+i,title:'Test invitational',score:68,
    strokes:136,holes:36,tier:6,points:60,place:1,field:72,stars:5,cut:false,played:false}))
  return s
}
test('unique teams, full rosters and per-division rankings',()=>{
  assert.equal(new Set(schools.map(p=>p.name)).size,250)
  for(const division of divisions){
    const group=schools.filter(p=>p.division===division)
    assert.equal(group.length,50)
    assert.equal(new Set(group.map(p=>p.rank)).size,50)
    assert.ok(group.every(p=>p.roster.length>=8&&p.needs>0&&p.development<=100))
  }
})
test('recruiting windows, messages and visits respect weekly time and budget',()=>{
  const s=candidate(120)
  const initial=s.inbox.length
  saveResume(s,'Match play specialist','Win a conference championship')
  outreach(s,0,'Introduction','Hello from Rye')
  assert.match(s.recruiting.timeline[0].body,/Résumé attached/)
  assert.equal(s.inbox.length,initial)
  assert.match(blocked(s,0,'Coach conversation'),/Opens/)
  s.week+=4
  evaluateWeek(s,25,false)
  assert.match(s.inbox[0].body,/Morgan/)
  assert.ok(!blocked(s,0,'Coach conversation'))
  outreach(s,0,'Coach conversation')
  assert.match(blocked(s,0,'Coach conversation'),/Follow up/)
  outreach(s,0,'Send results')
  assert.match(blocked(s,0,'Send results'),/Latest/)
  assert.match(blocked(s,0,'Campus visit'),/Opens/)
  s.plan=preset('Intensive')
  assert.match(blocked(s,0,'Camp'),/hours/)
  s.plan=preset('Clear')
  const cash=s.cash
  outreach(s,0,'Camp')
  outreach(s,1,'Camp')
  assert.equal(s.cash,cash-125)
  assert.equal(s.recruiting.hours,5)
  advance(s)
  assert.equal(s.recruiting.hours,0)
  s.week+=23
  outreach(s,0,'Campus visit')
  assert.equal(s.cash,cash-185)
  assert.equal(s.recruiting.hours,4)
})
test('scouts add player pressure and evaluate tournament performance',()=>{
  const s=candidate()
  for(let i=0;i<50;i++)outreach(s,i,'Introduction')
  const watched=observers(s,5)
  assert.ok(watched.length>0&&watched.length<=3)
  const live={observers:watched,through:0,spec:{id:5},playoff:[]}
  assert.ok(pressure(live)>pressure(live,false))
  s.tour.last=live
  evaluateWeek(s,2,true)
  assert.equal(s.schools[watched[0]].observations,1)
  assert.ok(s.schools[watched[0]].impression>0)
  assert.ok(evaluate(s,3,2)>evaluate(s,3,900))
})
test('academic-only offers and a reserved class seat survive until signing',()=>{
  const s=candidate()
  for(const i of [0,100])outreach(s,i,'Introduction')
  evaluateWeek(s,1,false)
  assert.ok(s.schools[0].award.athletic>0)
  assert.equal(s.schools[100].award.athletic,0)
  assert.ok(s.schools[100].award.academic>0)
  verbal(s,100)
  sign(s,100)
  assert.equal(s.signed,undefined)
  s.week=graduation(s)-windows['Division III'].signing
  s.gpa=1
  sign(s,100)
  assert.equal(s.signed,undefined)
  s.gpa=4
  sign(s,100)
  release(s)
  assert.equal(s.signed,100)
  assert.equal(s.recruiting.college.programId,100)
  assert.notEqual(s.recruiting.college.ratings,s.ratings)
})
test('a competing recruit can claim only an unreserved spot',()=>{
  const s=candidate(6),p=schools.find(p=>p.needs===1)
  const i=p.id
  target(s,i)
  outreach(s,i,'Introduction')
  evaluateWeek(s,5,false)
  verbal(s,i)
  const rival=s.tour.players[0]
  Object.assign(rival,{graduation:s.profile.graduation,preferences:[p.name],handicap:0,history:s.results})
  placeRecruit(s,rival,400)
  assert.equal(rival.commitment,undefined)
  release(s)
  placeRecruit(s,rival,400)
  assert.equal(rival.commitment,p.name)
  assert.equal(room(s,i),0)
  assert.equal(s.schools[i].award,undefined)
  assert.equal(s.inbox[0].program,i)
})
test('legacy slot preserves program IDs, signed offers and old results',()=>{
  const s=candidate()
  s.schools=Array.from({length:4},()=>({interest:76,contacted:4,offer:30}))
  delete s.recruiting
  s.signed=0
  const slot=upgrade({season:s,id:2,version:2,updated:0})
  assert.equal(slot.version,3)
  assert.equal(s.schools.length,250)
  assert.equal(s.recruiting.college.package.athletic,30)
  assert.equal(s.results.length,8)
  assert.deepEqual(upgrade(structuredClone(slot)),slot)
})
