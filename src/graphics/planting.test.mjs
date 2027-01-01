import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plant, plantingPlan } from './planting.ts'
import { courses } from '../world/generator.ts'
import { course } from '../world/course.ts'
import { clubs } from '../gameplay/venues.ts'
import { drivingRange, tourCourse } from '../gameplay/courseTerrain.ts'
import { iconicCourse, iconicVenues } from '../data/iconic.ts'

test('garden beds and grass drifts use rough on every course family',()=>{
  const regions=new Map(clubs.map(c=>[c.region,c]))
  const holes=[course.holes[0],...courses.map(c=>c.holes[5]),
    ...Array.from(regions.values(),c=>tourCourse(c).holes[0])]
  for(const hole of holes){
    const plants=plantingPlan(hole)
    assert.ok(plants.length>100&&plants.length<8000,hole.id)
    assert.ok(plants.some(p=>p.tile===plant.fescue))
    assert.ok(plants.some(p=>p.tile>plant.fescue))
    for(const p of plants){
      const ground=hole.terrain.sample(p.x,p.z)
      assert.equal(p.y,ground.height)
      assert.ok(Number.isFinite(p.y)&&p.height>0&&p.width>0)
      assert.ok(ground.lie==='rough'||ground.lie==='deepRough',hole.id)
      assert.equal(ground.surface,'rough')
    }
  }
  assert.deepEqual(plantingPlan(drivingRange().holes[0]),[])
})

test('stable azaleas frame Augusta, while links have open meadows',()=>{
  const venue=iconicVenues.find(v=>v.card.name==='Augusta National')
  const hole=iconicCourse(venue).holes[11]
  const flowers=plantingPlan(hole)
  assert.deepEqual(plantingPlan(hole),flowers)
  const blooms=flowers.filter(p=>p.tile<plant.evergreen)
  assert.ok(blooms.some(p=>Math.hypot(p.x-hole.pin.x,p.z-hole.pin.z)<32))
  assert.ok(blooms.some(p=>Math.hypot(p.x-hole.tee.x,p.z-hole.tee.z)<25))
  const links=courses.find(c=>c.id.startsWith('atlantic'))
  assert.ok(plantingPlan(links.holes[0]).every(p=>p.tile>=plant.fescue))
})
