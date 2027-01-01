import assert from 'node:assert/strict'
import test from 'node:test'
import { formatHandicap } from '../src/shared/handicap.ts'
import { start, enter, advance } from '../src/career/season.ts'
import { startEvent, step, skip, isOver } from '../src/career/circuit.ts'
import { outreach, saveResume, timelineText } from '../src/career/recruiting.ts'
import { signed } from '../src/career/round.ts'

const career=()=>start({first:'Sam',last:'Gray',town:'Rye',state:'NY',age:13,graduation:2032,
  hand:'left',height:66,skin:1,shirt:0,family:'Comfortable',handicap:18,
  strength:'Putting',weakness:'Bunker play',potential:95})

test('handicaps use golf notation, while scores keep their sign relative to par',()=>{
  for(const [stored,display] of [[18,'18.0'],[5.8,'5.8'],[0,'0.0'],[-.3,'+0.3'],[-3,'+3.0'],[-5,'+5.0']]){
    assert.equal(formatHandicap(stored),display)
  }
  assert.equal(formatHandicap(-0),'0.0')
  assert.equal(formatHandicap(-.01),'0.0')
  assert.equal(signed(3),'+3')
  assert.equal(signed(-3),'-3')
})

test('an under-par finish can move a regular handicap through scratch into plus',()=>{
  const s=career()
  assert.equal(formatHandicap(s.handicap),'18.0')
  s.handicap=.5
  s.results=Array.from({length:4},(_,i)=>({week:i-4,title:'Junior Open',tier:0,score:73,place:8,
    points:1,holes:18,field:24,strokes:73,stars:0,cut:false,played:true}))
  enter(s,0)
  startEvent(s,'Every shot')
  const live=s.tour.live
  for(let i=0;i<18;i++)step(s,live,i%4===0?3:4)
  // Other players can tie for first. Finish their playoff before posting.
  skip(s,live,true)
  assert.ok(isOver(live))
  advance(s)
  assert.equal(s.results.at(-1).strokes,67)
  assert.equal(formatHandicap(s.handicap),'+1.0')
  assert.equal(formatHandicap(s.history.at(-1).handicap),'+1.0')
})

test('new and legacy coach introductions display plus handicaps without editing saved text',()=>{
  const s=career()
  s.handicap=-3
  saveResume(s,'Match play specialist','Compete for a conference championship')
  outreach(s,0,'Introduction','Hello')
  const note=s.recruiting.timeline.find(item=>item.title==='Introduction')
  assert.match(note.body,/Handicap \+3\.0 · 0 starts/)
  const old={...note,body:note.body.replace('+3.0','-3')}
  assert.equal(timelineText(old),note.body)
  assert.match(old.body,/Handicap -3 /)
  assert.equal(timelineText({title:'Introduction',body:'Round score -3'}),'Round score -3')
})
