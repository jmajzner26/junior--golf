import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { bindSwingInput } from '../src/engine/swingInput.ts'
import { golfer } from '../src/engine/demo/fixture.ts'
import { atRest, simulate } from '../src/physics/shot.ts'
import { YARD } from '../src/shared/units.ts'

const hole={id:'flat',number:1,par:5,length:500,tee:{x:0,z:0},pin:{x:0,z:-500},
  terrain:{sample:()=>({surface:'fairway',height:0})}}
const course={id:'flat',name:'Test',holes:[hole]}
const calm={wind:{x:0,z:0}}

function shot(hand,ms,clubId='D',shape=0,type='normal'){
  const club=golfer.clubs.find(c=>c.id===clubId)
  const input={bearing:.38,hand,clubId,power:1,shape,type,timing:ms/125}
  const {result:r,landingPoint:p}=simulate(hole,atRest(hole,hole.tee),club,input,calm)
  const angle=r.strike.launchDirection
  return {shape:r.strike.shape,bend:p.x*Math.cos(angle)+p.z*Math.sin(angle),carry:r.carry}
}

test('hooks and slices curve well beyond the initial start line in both stances',()=>{
  for(const hand of ['left','right'])for(const dir of [-1,1]){
    const sign=dir*(hand==='left'?-1:1)
    for(const id of ['D','7I']){
      const push=shot(hand,dir*40,id),soft=shot(hand,dir*75,id),big=shot(hand,dir*110,id)
      assert.equal(push.shape,dir<0?'pull':'push')
      assert.ok(Math.abs(push.bend)<2*YARD)
      assert.equal(soft.shape,dir<0?'draw':'fade')
      assert.equal(big.shape,dir<0?'hook':'slice')
      assert.ok(sign*big.bend>16*YARD)
      assert.ok(sign*big.bend>big.carry*.08)
    }
    assert.equal(shot(hand,0,'D',dir).shape,dir<0?'draw':'fade')
    assert.equal(shot(hand,dir*110,'D',-dir).shape,dir<0?'draw':'fade')
    assert.equal(shot(hand,dir*110,'PW',0,'chip').shape,dir<0?'pull':'push')
  }
})

test('Space skips flight or roll once and holding it cannot start another shot',t=>{
  // Only the input binding needs a DOM target. Use real game state and events.
  class Surface extends EventTarget {closest(){return null}}
  const original=globalThis.Element
  globalThis.Element=Surface
  t.after(()=>{if(original===undefined)delete globalThis.Element;else globalThis.Element=original})
  for(const motion of ['flight','roll']){
    const win=new Surface(),root=new Surface()
    root.ownerDocument={defaultView:win}
    root.querySelector=()=>null
    const game=createGame(course,golfer),control=createGame(course,golfer)
    const dispose=bindSwingInput(game,root)
    const read=game.store.getState
    const key=(type,repeat=false)=>win.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code:'Space',repeat}))
    let ended=0,landed=0
    game.on('shotEnded',()=>ended++)
    game.on('landed',()=>landed++)
    game.hit(.6)
    control.hit(.6)
    control.advance(90)
    for(let i=0;i<1800 && read().ball.motion!==motion;i++)game.advance(1/120)
    assert.equal(read().ball.motion,motion)
    key('keydown',true)
    assert.equal(read().phase,'moving')
    key('keydown')
    assert.equal(read().phase,'ready')
    assert.deepEqual(read().lastShot,control.store.getState().lastShot)
    assert.equal(read().strokes,1)
    assert.equal(landed,1)
    assert.equal(ended,1)
    key('keydown',true)
    key('keydown')
    assert.equal(read().swing.stage,'idle')
    key('keyup')
    key('keydown')
    assert.equal(read().swing.stage,'backswing')
    dispose()
    key('keydown')
    assert.equal(read().swing.stage,'idle')
  }
})
