// Run with node --experimental-strip-types src/world/validate.mjs
import assert from 'node:assert/strict'
import {courses,generateCourse} from './generator.ts'
import {routings} from './routings.ts'
import {createGame} from '../engine/game.ts'
import {advancedBag} from '../gameplay/bag.ts'
import {golfer} from '../engine/demo/fixture.ts'
import {distance} from '../shared/units.ts'
import {RADIUS} from '../physics/shot.ts'

const player={...golfer,clubs:advancedBag()}
const aim=(from,to)=>Math.atan2(to.x-from.x,from.z-to.z)
function play(course,i){
  const game=createGame(course,player,i,course.weather)
  const read=game.store.getState
  const {hole}=read(),{pin,terrain}=hole
  const log=[]
  let event
  game.on('holeCompleted',e=>event=e)
  for(let turn=0;turn<9&&!event;turn++){
    const {ball,phase}=read()
    assert.equal(phase,'ready')
    const p=ball.position,left=distance(p,pin)
    assert.ok(Math.abs(p.y-terrain.sample(p.x,p.z).height-RADIUS)<1e-5)
    let target=pin
    if(left>223||read().lastShot?.penalty&&left>120){
      const advance=Math.min(242,left-91)
      for(let n=0;n<100;n+=3){
        const s=-p.z+advance-n,x=hole.layout().center(s)
        if(terrain.sample(x,-s).surface==='fairway'&&hole.layout().fields(x,s)(5)>11){target={x,z:-s};break}
      }
    }
    const putt=ball.surface==='green'
    const d=distance(p,target)
    const club=putt?'P':player.clubs.filter(c=>c.kind!=='putter'&&c.range>d*1.11).at(-1)?.id??'D'
    let bearing=aim(p,target)
    for(let j=0;j<3;j++){
      game.configure({clubId:club,type:putt?'putt':d<26?'chip':'normal',bearing})
      game.targetDistance(d+(putt?.12:0))
      const {finish}=read().estimate
      const delta=aim(p,target)-aim(p,finish)
      if(Math.abs(delta)*d<.018)break
      bearing+=Math.atan2(Math.sin(delta),Math.cos(delta))
    }
    if(!putt&&terrain.sample(read().estimate.finish.x,read().estimate.finish.z).surface==='water'){
      // The first line is guarded. Lay up short or use the next longer club to carry.
      const longer=player.clubs[Math.max(0,player.clubs.findIndex(c=>c.id===club)-2)]
      game.configure({clubId:longer.id,type:'normal',bearing:aim(p,target)})
      game.targetDistance(target===pin?d+3:d-36)
    }
    assert.ok(game.hit())
    game.advance(40)
    const {lastShot}=read()
    log.push([club,Math.round(left*10)/10,lastShot.end.surface,lastShot.penalty])
  }
  assert.equal(event?.holeId,hole.id,hole.id+' '+JSON.stringify(log))
  return log.length
}
const failed=[]
for(const [j,c] of courses.entries()){
  assert.equal(c.holes.length,18)
  const counts=[]
  const variants=[0,1,2].flatMap(t=>[0,1,2].map(pin=>generateCourse(routings[j],t,pin)))
  for(const [i,h] of c.holes.entries()){
    try{
      const {terrain}=h
      for(const p of h.boxes)assert.equal(terrain.sample(p.x,p.z).surface,'tee')
      for(const p of h.pins)assert.equal(terrain.sample(p.x,p.z).surface,'green')
      if(process.argv[2]&&process.argv[2]!==h.id)continue
      const l=h.layout()
      let lanes=0
      for(let s=0;s<l.length;s+=2)if(terrain.sample(l.center(s),-s).surface==='fairway')lanes++
      assert.ok(lanes>6,'missing fairway '+h.id)
      for(const v of variants){
        try{counts.push(play(v,i))}catch(e){failed.push(v.id+' '+h.id);console.log(v.id,e.message.split('\n')[0])}
      }
    }catch(e){failed.push(h.id);console.log(h.id,e.message)}
  }
  const copy=generateCourse(routings[j])
  const at=h=>h.terrain.sample(4,-72)
  const a=at(c.holes[0])
  at(c.holes[17])
  assert.deepEqual(at(copy.holes[0]),a)
  console.log(c.name,c.yards,'par',c.par,'rating',c.rating,'slope',c.slope,'holed',counts.length,'setups')
}
if(process.argv[2])assert.ok(courses.some(c=>c.holes.some(h=>h.id===process.argv[2])))
assert.deepEqual(failed,[])
