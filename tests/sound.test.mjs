import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/engine/game.ts'
import { course,golfer } from '../src/engine/demo/fixture.ts'
import { bindShots,createSound } from '../src/audio/sound.ts'
import { choices,clubSound,shotLevel,tuning,waveform } from '../src/audio/strikes.ts'

test('all fourteen slots use their club sound even with custom equipment names',()=>{
  assert.deepEqual(golfer.clubs.map(c=>clubSound({...c,name:'Fitted club'})),[
    'Driver','Wood','Wood','Iron','Iron','Iron','Iron','Iron','Iron',
    'Wedge','Wedge','Wedge','Wedge','Putter'
  ])
  assert.equal(new Set(golfer.clubs.map(c=>clubSound(c)+tuning(c))).size,14)
  assert.ok(shotLevel({power:.2})<shotLevel({power:1}))
  assert.ok(shotLevel({type:'chip',power:.7})<shotLevel({power:.7}))
})

test('audio has distinct, finite, unclipped signals with silent tails',()=>{
  for(const rate of [44100,48000]){
    const peaks=new Set()
    for(const sound of [...choices,'Fairway','Rough','Swing']){
      const data=waveform(sound,rate)
      const peak=data.reduce((n,v)=>Math.max(n,Math.abs(v)),0)
      assert.ok(peak>.15&&peak<1,sound)
      assert.ok(Math.abs(data.at(-1))<.002,sound)
      peaks.add(peak)
    }
    assert.equal(peaks.size,choices.length+3)
  }
})

test('water entry is short and keeps the bass and peak below a heavy impact',()=>{
  for(const rate of [44100,48000]){
    const data=waveform('Water',rate)
    const filter=1-Math.exp(-2*Math.PI*250/rate)
    let low=0,bass=0,total=0,peak=0
    for(const v of data){
      low+=filter*(v-low)
      bass+=low*low
      total+=v*v
      peak=Math.max(peak,Math.abs(v))
    }
    assert.ok(data.length<=rate*.5)
    assert.ok(peak<=.4)
    assert.ok(bass<total*.08)
  }
})

test('a canceled swing is silent and skipping a shot cannot repeat the impact',()=>{
  let now=0
  const game=createGame(course,golfer,0,undefined,()=>now)
  const sounds=[],prepared=[]
  const off=bindShots(game,{prepare:id=>prepared.push(id),play:id=>{sounds.push(id)}})
  game.configure({clubId:'7I'})
  game.swingClick()
  game.cancelSwing()
  assert.deepEqual(prepared,['Iron','Swing'])
  assert.deepEqual(sounds,[])
  now=500
  game.swingClick()
  now+=950
  game.swingClick()
  now+=400
  game.swingClick()
  game.advance(90)
  assert.deepEqual(sounds,['Swing','Iron','Fairway'])
  off()
  game.restart()
  game.hit(0)
  assert.deepEqual(sounds,['Swing','Iron','Fairway'])
})

test('audio starts on demand, reuses buffers, respects mute and closes on teardown',()=>{
  const original=globalThis.AudioContext
  const calls=[]
  class Node {
    gain={value:0,setTargetAtTime:v=>calls.push(v)}
    playbackRate={value:1}
    connect(other){return other}
    disconnect(){}
    stop(){}
    start(){calls.push('start')}
  }
  globalThis.AudioContext=class {
    state='running'
    sampleRate=48000
    createGain(){return new Node()}
    createBufferSource(){return new Node()}
    createBuffer(_,n){calls.push('buffer');return {getChannelData:()=>new Float32Array(n)}}
    async close(){calls.push('close')}
  }
  try{
    const audio=createSound()
    audio.setVolume(0)
    audio.play('Horn')
    assert.deepEqual(calls,[])
    audio.setVolume(50)
    audio.prepare('Iron')
    audio.play('Iron')
    audio.setVolume(65)
    audio.play('Iron')
    audio.setVolume(0)
    audio.play('Driver')
    audio.dispose()
    audio.play('Driver')
    assert.deepEqual(calls,['buffer','start',.65,'start',0,'close'])
  }finally{
    globalThis.AudioContext=original
  }
})

function playOn(ground,clubId='7I',skip=false){
  const terrain={sample(x,z){return {height:0,...(z>=-1?{surface:'tee'}:ground(-z))}}}
  const game=createGame({...course,holes:[{...course.holes[0],terrain}]},golfer)
  const sounds=[]
  const off=bindShots(game,{prepare(){},play(name){sounds.push(name)}})
  assert.ok(game.configure({clubId,power:1}))
  assert.ok(game.hit())
  if(skip)game.advance(90)
  else for(let frame=0;frame<2000&&game.store.getState().phase==='moving';frame++)game.advance(1/60)
  assert.ok(game.store.getState().lastShot)
  game.advance(90)
  off()
  return sounds
}

test('contact follows the actual club and first landing surface, without extra putt thumps',()=>{
  for(const [club,impact,surface,landing] of [
    ['D','Driver','fairway','Fairway'],['3W','Wood','rough','Rough'],
    ['7I','Iron','green','Green'],['PW','Wedge','sand','Sand'],
    ['60','Wedge','fringe','Fairway']
  ])assert.deepEqual(playOn(()=>({surface}),club),[impact,landing])
  assert.deepEqual(playOn(()=>({surface:'green'}),'P'),['Putter'])
})

test('splash exactly once on first contact or later water entry, including skipped shots',()=>{
  for(const skip of [false,true]){
    assert.deepEqual(playOn(()=>({surface:'water'}),'7I',skip),['Iron','Water'])
    assert.deepEqual(playOn(d=>({surface:d>164?'water':'green'}),'7I',skip),['Iron','Green','Water'])
    assert.deepEqual(playOn(()=>({surface:'water',penaltyArea:'yellow'}),'P',skip),['Putter','Water'])
  }
})

test('no splash flying over a pond, in a dry penalty area or out of bounds',()=>{
  assert.deepEqual(playOn(d=>({surface:d<80?'water':'fairway'})),['Iron','Fairway'])
  assert.deepEqual(playOn(()=>({surface:'rough',penaltyArea:'red'})),['Iron','Rough'])
  assert.deepEqual(playOn(()=>({surface:'out'})),['Iron'])
})
