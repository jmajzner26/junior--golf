import test from 'node:test'
import assert from 'node:assert/strict'
import { iconicCourse, iconicVenues, iconicTerrain } from '../data/iconic.ts'
import { createGame } from '../engine/game.ts'
import { golfer } from '../engine/demo/fixture.ts'
import { distance, YARD } from '../shared/units.ts'
import { TourTerrain } from '../gameplay/courseTerrain.ts'

test('20 iconic venues have distinct playable courses and 360 scorecard entries',()=>{
  const totals=[[7009,70],[6536,72],[6721,72],[7186,71],[6932,70],[6935,72],[6648,72],
    [7555,72],[7255,71],[7089,71],[7209,71],[6711,70],[6592,70],[7381,71],
    [6828,72],[6566,72],[6574,70],[7489,71],[6853,71],[7588,70]]
  const ids=new Set()
  assert.equal(iconicVenues.length,20)
  assert.equal(new Set(iconicVenues.map(v=>v.card.name)).size,20)
  for(const v of iconicVenues){
    const course=iconicCourse(v)
    assert.equal(course.holes.length,18)
    let yards=0,par=0
    for(const [i,h] of course.holes.entries()){
      const field=h.terrain
      assert.ok(field instanceof TourTerrain)
      assert.equal(h.number,i+1)
      assert.equal(h.par,+v.card.pars[i])
      assert.equal(Math.round(distance(h.tee,h.pin)/YARD),v.card.yards[i])
      assert.equal(field.sample(h.tee.x,h.tee.z).surface,'tee')
      assert.equal(field.sample(h.pin.x,h.pin.z).surface,'green')
      assert.ok(Number.isFinite(field.sample(0,-h.length*.5).height))
      assert.ok([3,4,5].includes(h.par))
      yards+=Math.round(h.length/YARD)
      par+=h.par
      ids.add(h.id)
      const game=createGame(course,golfer,i)
      const {hole,estimate}=game.store.getState()
      assert.equal(hole.number,i+1)
      assert.ok(Number.isFinite(estimate.finish.z)&&Number.isFinite(estimate.finish.x))
      field.release()
    }
    assert.deepEqual([yards,par],totals[v.rank-1])
    assert.equal(course.name,v.card.name)
  }
  assert.equal(ids.size,360)
})

test('signature hazards and tree collisions agree with the course book',()=>{
  for(const [rank,num,fromTee] of [[2,16,100],[8,12,155*YARD-26],[18,9,103]]){
    const venue=iconicVenues[rank-1]
    const preview=iconicTerrain(venue.holes[num-1])
    const course=iconicCourse(venue)
    const h=course.holes[num-1]
    assert.deepEqual(h.terrain.sample(0,-fromTee),preview.sample(0,-fromTee))
    assert.equal(h.terrain.sample(0,-fromTee).surface,'water')
    const game=createGame(course,golfer,num-1)
    assert.equal(game.store.getState().hole.number,num)
    assert.ok(Number.isFinite(game.store.getState().estimate.finish.x))
    h.terrain.release()
    preview.release()
  }
  const pines=iconicTerrain(iconicVenues[7].holes[11])
  assert.ok(pines.trees.length>40)
  assert.equal(iconicTerrain(iconicVenues[2].holes[0]).trees.length,0)
  assert.equal(iconicTerrain(iconicVenues[11].holes[13]).sand.length,0)
  const home=iconicTerrain(iconicVenues[14].holes[17])
  for(const yards of [250,280]){
    const tree=home.trees.find(t=>t.z===-yards*YARD)
    assert.ok(tree&&home.treesNear(tree.x,tree.z).includes(tree))
  }
  home.release()
  pines.release()
})
