import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { course, golfer } from '../src/engine/demo/fixture.ts'
import { advancedBag } from '../src/gameplay/bag.ts'
import { drops } from '../src/gameplay/relief.ts'
import { atRest, simulate, STEP, RADIUS } from '../src/physics/shot.ts'
import { airDensity } from '../src/physics/flight.ts'
import { DEG, distance, YARD } from '../src/shared/units.ts'

const clubs=advancedBag()
const calm={wind:{x:0,z:0}}
const tee={x:0,z:0}
const pin={x:0,z:-500}
const flat=()=>({surface:'fairway',height:0})
const green=()=>({surface:'green',height:0})
const hole=(sample,trees=[])=>({...course.holes[0],pin,terrain:{sample,trees}})
function shoot(club,{sample=flat,trees,weather=calm,power=1,bearing=0,timing=0}={}) {
  const h=hole(sample,trees)
  return simulate(h,atRest(h,tee),club,{clubId:club.id,bearing,power,timing},weather)
}
const speed=v=>Math.hypot(v.x,v.y,v.z)
const near=(n,target,tolerance)=>assert.ok(Math.abs(n-target)<tolerance,n+' vs '+target)

const targets=[280,255,235,215,202,188,175,162,149,136,120,105,85,20]
test('fixed step and complete stock bag',()=>{
  assert.ok(STEP<=1/120)
  assert.equal(clubs.length,14)
  assert.equal(new Set(clubs.map(c=>c.id)).size,14)
  for(const c of clubs) {
    for(const field of ['loft','length','launch','ballSpeed','spinRate','forgiveness','dispersion','shotHeight'])
      assert.ok(Number.isFinite(c[field]),c.name+' '+field)
    assert.ok(c.loft>0 && c.loft<Math.PI/2 && c.forgiveness<=1)
  }
})
for(const [i,target] of targets.entries()) {
  const c=clubs[i]
  test(c.name+' calibrated '+target+' yd '+(i===13?'green roll':'carry'),()=>{
    const {result:r,landing,frames}=shoot(c,{sample:i===13?green:flat})
    near(c.range/YARD,target,.01)
    near((i===13?r.distance:r.carry)/YARD,target,.15)
    near(r.apex,c.shotHeight,.1)
    near(r.spinRate,c.spinRate,.01)
    near(r.ballSpeed,c.ballSpeed,.01)
    near(r.launchAngle,c.launch,.001)
    assert.equal(r.lateralMiss,0)
    if(i===13) {
      assert.equal(landing,0)
      assert.equal(r.carry,0)
      assert.equal(r.bounces,0)
    } else {
      assert.ok(r.landingAngle>28*DEG && r.landingAngle<65*DEG)
      assert.ok(frames[landing-1].spinRate<c.spinRate)
      assert.ok(r.bounces>0 && r.bounces<=4)
    }
    assert.ok(r.duration<15)
    assert.ok(speed(frames.at(-1).velocity)<.01)
    for(let j=1;j<frames.length;j++) {
      const f=frames[j]
      assert.ok(f.position.y>=RADIUS-1e-8 && Number.isFinite(f.position.z))
      if(j>=landing && landing && f.position.y<RADIUS+.0001)
        assert.ok(speed(f.velocity)<=speed(frames[j-1].velocity)+.05)
    }
  })
}

test('headwind, tailwind, crosswind and altitude change flight',()=>{
  const carry=(z,x=0)=>shoot(clubs[0],{weather:{wind:{x,z}}}).result
  const normal=carry(0).carry
  assert.ok(carry(5).carry<normal && carry(-5).carry>normal)
  const left=carry(0,-4),right=carry(0,4)
  assert.ok(right.lateralMiss>4)
  near(left.lateralMiss,-right.lateralMiss,.001)
  assert.ok(airDensity({...calm,temperatureC:35})<airDensity(calm))
  assert.ok(shoot(clubs[0],{weather:{...calm,altitude:1700}}).result.carry>normal)
})

test('tilted spin curves away from initial line and the trajectory is reproducible',()=>{
  const shot=()=>shoot(clubs[0],{timing:.72}).result
  const r=shot()
  assert.ok(r.lateralMiss>r.carry*Math.sin(r.strike.launchDirection))
  assert.deepEqual(shot(),r)
})

test('elevated landing and uphill and downhill putts use sampled heights',()=>{
  const incline=grade=>(x,z)=>({height:-grade*z,surface:'green'})
  assert.ok(shoot(clubs[6],{sample:incline(.06)}).result.carry<clubs[6].range)
  const putt=grade=>shoot(clubs[13],{power:.4,sample:incline(grade)}).result
  assert.ok(putt(.03).distance<putt(0).distance)
  assert.ok(putt(-.03).distance>putt(0).distance)
  const side=shoot(clubs[13],{power:.4,sample:x=>({surface:'green',height:.025*x})})
  assert.ok(side.result.lateralMiss<-.5)
  near(side.result.end.position.y,.025*side.result.end.position.x+RADIUS,.00001)
})

test('lies alter contact and rollout, with exposed flyers and buried grass',()=>{
  const shot=(lie,exposure=.5)=>shoot(clubs[6],{sample:()=>({...flat(),lie,exposure})}).result
  const stock=shot('fairway')
  const flyer=shot('rough',.9)
  assert.ok(flyer.strike.flyer && flyer.carry>stock.carry && flyer.spinRate<stock.spinRate)
  assert.ok(shot('rough',.1).carry<shot('rough').carry)
  assert.ok(shot('firstCut').carry>shot('rough').carry)
  assert.ok(shot('deepRough').carry<shot('rough').carry)
  assert.ok(shot('drySand').carry<shot('wetSand').carry)
  assert.ok(shot('pineStraw').carry<stock.carry)
  const run=lie=>{const r=shot(lie);return r.distance-r.carry}
  assert.ok(run('cartPath')>run('tee') && run('tee')>run('drySand'))
  assert.ok(run('fringe')>run('deepRough'))
})

test('hard paths cannot bounce forever or add energy, even at 110%',()=>{
  const sample=()=>({...flat(),lie:'cartPath'})
  const {frames,result,landing}=shoot(clubs[0],{sample,power:1.1})
  assert.ok(result.bounces<=8 && result.duration<30)
  for(let i=landing;i<frames.length;i++){
    const f=frames[i]
    if(f.position.y===RADIUS) assert.ok(speed(f.velocity)<=speed(frames[i-1].velocity)+.05)
  }
  assert.ok(speed(frames.at(-1).velocity)<.01)
})

test('trunk sweep catches thin obstacles and canopy dissipates energy',()=>{
  const trunk={x:0,z:-4.15,baseY:0,height:14,crownRadius:3,crownBase:5,trunkRadius:.035}
  const hit=shoot(clubs[0],{trees:[trunk]}).result
  assert.equal(hit.treeHits,1)
  assert.ok(hit.end.position.z>0)
  const crown=shoot(clubs[0],{trees:[{...trunk,x:1,z:-36}]}).result
  assert.ok(crown.treeHits>0 && crown.carry<clubs[0].range)
  assert.equal(shoot(clubs[0],{trees:[{...trunk,x:4}]}).result.treeHits,0)
})

test('water uses the last crossing, not the first overflight, and restricts yellow relief',()=>{
  for(const penaltyArea of ['yellow','red']){
    const sample=(x,z)=>z< -230 || (z< -30 && z> -50)?{surface:'water',height:0,penaltyArea}:flat()
    const {relief,penalty,end}=shoot(clubs[0],{sample}).result
    assert.equal(penalty,1)
    near(relief.reference.z,-230,.001)
    assert.equal(end.surface,'fairway')
    assert.equal(relief.options.some(o=>o.method==='lateral'),penaltyArea==='red')
    for(const o of relief.options.filter(o=>o.method!=='replay')){
      assert.ok(distance(o.position,pin)>=distance(relief.reference,pin))
      assert.equal(sample(o.position.x,o.position.z).surface,'fairway')
      if(o.method==='lateral') assert.ok(distance(o.position,relief.reference)<=2*clubs[0].length)
    }
  }
})

test('a water drop cannot be charged twice and unplayable drops require a valid spot',()=>{
  const g=createGame(course,golfer)
  g.configure({clubId:'5W',bearing:.125})
  g.hit()
  g.advance(60)
  assert.equal(g.store.getState().lastShot.relief.reason,'red')
  assert.equal(g.takeDrop(100),false)
  assert.equal(g.takeDrop(0),true)
  assert.equal(g.takeDrop(0),false)
  assert.equal(g.store.getState().strokes,2)
  g.restart()
  assert.equal(g.takeDrop(0),false)
  g.hit()
  g.advance(60)
  assert.ok(g.takeDrop(0))
  assert.equal(g.store.getState().strokes,2)
})

test('bunker unplayable options stay in the bunker unless taking two-stroke relief or replay',()=>{
  const sample=(x,z)=>z< -95?{height:0,surface:'sand',bunkerId:'a'}:flat()
  const options=drops(hole(sample),'unplayable',{x:0,z:-100},tee,1.1)
  assert.ok(options.some(o=>o.method==='outsideBunker'))
  for(const o of options) {
    if(o.method==='replay') continue
    const outside=o.method==='outsideBunker'
    assert.equal(o.penalty,outside?2:1)
    assert.equal(sample(o.position.x,o.position.z).surface,outside?'fairway':'sand')
  }
})

test('career growth refits carry and launch speed between shots',()=>{
  const g=createGame(course,golfer)
  const player={...golfer,attributes:{...golfer.attributes,power:90}}
  assert.ok(g.updateGolfer(player))
  g.hit()
  assert.equal(g.updateGolfer(golfer),false)
  g.advance(60)
  const r=g.store.getState().lastShot
  assert.ok(r.carry>clubs[0].range)
  near(r.carry,advancedBag(90)[0].range,.02)
  g.updateGolfer(golfer)
  near(g.store.getState().golfer.clubs[0].range,280*YARD,.01)
})
test('dry marked areas allow play as it lies or relief for a single stroke',()=>{
  const sample=(x,z)=>z< -210 ? {...flat(),penaltyArea:'yellow'} : flat()
  const match=createGame({...course,holes:[hole(sample)]},golfer)
  match.hit()
  match.advance(60)
  assert.equal(match.store.getState().strokes,1)
  assert.ok(match.store.getState().ball.position.z< -210)
  const options=match.dropOptions()
  assert.equal(options.some(o=>o.method==='lateral'),false)
  assert.ok(match.takeDrop(options.findIndex(o=>o.method==='backOnLine')))
  assert.equal(match.store.getState().strokes,2)
  assert.ok(match.store.getState().ball.position.z> -210)
})

test('drop candidates avoid prohibited terrain and out of bounds requires replay',()=>{
  const h=hole((x,z)=>({...flat(),noDrop:z> -100}))
  const choices=drops(h,'unplayable',{x:0,z:-100},tee,1.1)
  assert.deepEqual(choices.map(o=>o.method),['replay'])
  const {result}=shoot(clubs[0],{sample:(x,z)=>z< -200?{height:0,surface:'out'}:flat()})
  assert.equal(result.penalty,1)
  assert.equal(result.relief.reason,'out')
  assert.equal(result.relief.options.length,1)
  assert.equal(result.end.position.z,0)
  near(result.carry/YARD,280,.1)
})
