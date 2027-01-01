import test from 'node:test'
import assert from 'node:assert/strict'
import { schedule } from '../data/career.ts'
import { courseTotals, layout, tournamentTees, venue } from '../data/fields.ts'
import { startEvent } from './circuit.ts'
import { start, enter, careerBag } from './season.ts'
import { course } from '../engine/demo/fixture.ts'
import { distance, YARD } from '../shared/units.ts'
import { recommend } from '../gameplay/setup.ts'

const events=Array.from({length:52},(_,week)=>schedule(week)).flat()
const profile={first:'Kevin',last:'Lane',town:'Rye',state:'NY',age:13,graduation:2032,
  hand:'left',height:60,skin:1,shirt:0,archetype:'Magician'}

test('junior tees progress by age across the tour and match playable round yardages',()=>{
  const bag=careerBag(start(profile))
  for(const event of events){
    let prior=0
    for(let age=12;age<=18;age++){
      const t=tournamentTees(event,age)
      const opening=courseTotals(t)
      assert.ok(opening.yards>prior)
      prior=opening.yards
      const target=[5500,5600,6000,6200,6500,6700,7000][age-12]
      assert.equal(opening.yards,event.holes===9?target/2:target)
      assert.equal(t.teeYards.slice(0,9).reduce((n,y)=>n+y,0),target/2)
      for(let r=0;r<Math.ceil(t.holes/18);r++){
        let yards=0
        for(let i=r*18;i<Math.min(t.holes,(r+1)*18);i++){
          const h=layout(t,i)
          const hole=venue(course,t,i).holes[0]
          const terrain=hole.terrain
          assert.equal(terrain.sample(hole.tee.x,hole.tee.z).surface,'tee')
          assert.equal(terrain.sample(hole.pin.x,hole.pin.z).surface,'green')
          assert.deepEqual(terrain.design.pin,layout(t,i%18).pin)
          assert.equal(hole.length,distance(hole.tee,hole.pin))
          assert.equal(Math.round(hole.length/YARD),h.yards)
          if(age<=13&&h.par===4)assert.ok(h.yards<=370)
          if(age<16&&h.par===3){
            assert.ok(h.yards<=[120,130,141,153][age-12])
            const shot=recommend({position:hole.tee,surface:'tee'},hole,bag)
            assert.ok(!['D','3W','5W'].includes(shot.clubId))
          }
          yards+=h.yards
          terrain.release()
        }
        assert.ok(Math.abs(yards-opening.yards)<=45)
        assert.deepEqual(courseTotals(t,r),{par:t.holes===9?36:72,yards})
      }
    }
  }
})

test('age-only saved draws retain their previous tees',()=>{
  const event=schedule(0)[0]
  assert.equal(courseTotals({...event,teeAge:13}).yards,4560)
  assert.deepEqual(courseTotals({...event,teeAge:18}),courseTotals(event))
})

test('the event date determines tees for registration, practice, simulation and saved rounds',()=>{
  const s=start(profile)
  s.week=52
  const expected=tournamentTees(schedule(s.week)[0],s.profile.age)
  assert.equal(expected.teeAge,14)
  enter(s,0)
  startEvent(s,'Every shot',[],true)
  assert.deepEqual(s.tour.practice.spec,expected)
  delete s.tour.practice
  startEvent(s,'Simulate event')
  const saved=JSON.parse(JSON.stringify(s.tour.live))
  assert.deepEqual(saved.spec,JSON.parse(JSON.stringify(expected)))
  s.week+=52
  assert.deepEqual(courseTotals(saved.spec),courseTotals(expected))
  assert.ok(courseTotals(saved.spec).yards<courseTotals(tournamentTees(schedule(s.week)[0],s.profile.age)).yards)
  for(const stage of ['College','PGA Tour']){
    const t=schedule(0,stage)[0]
    assert.deepEqual(tournamentTees(t,13),t)
  }
})
