import type { Game } from '../engine/game.ts'
import { choices,clubSound,landingSound,shotLevel,tuning,waveform,type Sound } from './strikes.ts'

const key='road-to-d1:sound:1'
let volume=65
try {
  const value=localStorage.getItem(key)
  if(value!==null && /^\d{1,3}$/.test(value) && +value<=100)volume=+value
} catch { /* Keep the session volume if browser storage is disabled. */ }

export function createSound(){
  let context:AudioContext|undefined
  let gain:GainNode|undefined
  const voices=new Set<AudioBufferSourceNode>()
  const buffers=new Map<Sound,AudioBuffer>()
  let closed=false
  function prepare(sound:Sound){
    if(closed||!volume||typeof AudioContext==='undefined')return
    try{
      if(!context){
        context=new AudioContext({latencyHint:'interactive'})
        gain=context.createGain()
        gain.gain.value=volume/100
        gain.connect(context.destination)
      }
      if(context.state!=='running')void context.resume().catch(()=>{})
      if(!buffers.has(sound)){
        const data=waveform(sound,context.sampleRate)
        const buffer=context.createBuffer(1,data.length,context.sampleRate)
        buffer.getChannelData(0).set(data)
        buffers.set(sound,buffer)
      }
      return buffers.get(sound)
    }catch{ return } // A blocked audio device must never prevent a shot.
  }
  function silence(){
    for(const source of voices)source.stop()
    voices.clear()
  }
  function play(sound:Sound,level=1,pitch=1,delay=0){
    const buffer=prepare(sound)
    if(!buffer||!context||!gain)return
    try{
      if(sound==='Horn')silence()
      const source=context.createBufferSource()
      const trim=context.createGain()
      trim.gain.value=level
      source.buffer=buffer
      source.playbackRate.value=pitch*(.96+.04*level)
      source.connect(trim).connect(gain)
      source.onended=()=>{
        source.disconnect()
        trim.disconnect()
        voices.delete(source)
      }
      source.start(context.currentTime+Math.max(0,delay))
      voices.add(source)
      return ()=>{if(voices.has(source))source.stop()}
    }catch{ /* Ignore transient output device failures. */ }
  }
  function setVolume(value:number){
    if(!Number.isFinite(value))return
    volume=Math.max(0,Math.min(100,Math.round(value)))
    if(context&&gain)gain.gain.setTargetAtTime(volume/100,context.currentTime,.005)
    if(!volume)silence()
    try{localStorage.setItem(key,String(volume))}catch{ /* Session only. */ }
  }
  function dispose(){
    closed=true
    silence()
    gain?.disconnect()
    buffers.clear()
    if(context)void context.close().catch(()=>{})
  }
  return {prepare,play,silence,setVolume,dispose}
}

// Warm up on the first click so the third click only starts a cached buffer.
// The engine emits shotStarted once, including on shots with skipped flight.
export function bindShots(game:Game,audio:Pick<ReturnType<typeof createSound>,'prepare'|'play'>){
  const club=(id:string)=>game.store.getState().golfer.clubs.find(c=>c.id===id)
  let cancelAir:(()=>void)|undefined
  let wet=false
  function stopAir(){cancelAir?.();cancelAir=undefined}
  const warm=game.on('backswing',()=>{
    const selected=club(game.store.getState().shot.clubId)
    if(!selected)return
    audio.prepare(clubSound(selected))
    if(selected.kind!=='putter')audio.prepare('Swing')
  })
  const down=game.on('downswing',swing=>{
    const shot=game.store.getState().shot
    if(shot.type==='putt')return
    const level=shotLevel({...shot,power:swing.power})
    cancelAir=audio.play('Swing',level*level,1,swing.downswingMs/1000-.16)
  })
  const hit=game.on('shotStarted',input=>{
    stopAir()
    wet=false
    const selected=club(input.clubId)
    if(!selected)return
    const {swing,ball}=game.store.getState()
    const level=shotLevel(input)
    const contact=swing.strike?.contact
    const pitch=tuning(selected)*(contact==='thin'?1.09:contact==='fat'?.92:1)
    audio.play(clubSound(selected),level*(contact==='fat'?.72:1),pitch)
    if(ball.surface==='sand'&&selected.kind!=='putter')audio.play('Sand',level*.77,1.08,.009)
  })
  const land=game.on('landed',ball=>{
    const sound=landingSound(ball)
    if(!sound)return
    wet=sound==='Water'
    const v=ball.velocity
    const speed=Math.hypot(v.x,v.y,v.z)
    audio.play(sound,wet?1:.55+.45*Math.min(1,speed/9))
  })
  // A roll or second bounce into water can follow a dry first landing.
  // The end position already includes relief. Dry marked areas are playable
  // (no mandatory penalty), and out-of-bounds also costs a stroke.
  const end=game.on('shotEnded',result=>{
    const reason=result.relief?.reason
    if(!wet&&result.penalty&&(reason==='red'||reason==='yellow'))audio.play('Water',.74,.93)
  })
  const cancel=game.on('swingCancelled',stopAir)
  const reset=game.on('restarted',stopAir)
  return ()=>{stopAir();warm();down();hit();land();end();cancel();reset()}
}

export function mountSound(panel?:HTMLElement,game?:Game){
  const audio=createSound()
  const unbind=game&&bindShots(game,audio)
  const controls=panel&&document.createElement('div')
  if(controls&&panel){
    controls.className='club-audio'
    controls.innerHTML=`
      <label>Sound volume <output></output>
        <input type="range" aria-label="Sound volume" min="0" max="100" step="1">
      </label>
      <div role="group" aria-label="Preview sounds"></div>`
    const slider=controls.querySelector('input')!
    const display=controls.querySelector('output')!
    const group=controls.querySelector('div')!
    for(const sound of choices){
      const button=document.createElement('button')
      button.type='button'
      button.textContent=sound
      button.setAttribute('aria-label','Preview '+sound.toLowerCase())
      button.onclick=()=>{
        audio.silence()
        const swing=sound==='Driver'||sound==='Wood'||sound==='Iron'||sound==='Wedge'
        if(swing)audio.play('Swing')
        audio.play(sound,1,1,swing?.16:0)
        button.blur()
      }
      group.append(button)
    }
    function sync(){
      slider.value=String(volume)
      display.value=volume?volume+'%':'Muted'
      for(const button of group.querySelectorAll('button'))button.disabled=!volume
    }
    sync()
    slider.oninput=()=>{audio.setVolume(slider.valueAsNumber);sync()}
    // Preview once at release, not on every pixel of a slider drag.
    slider.onchange=e=>{
      e.stopPropagation()
      audio.play('Horn')
    }
    slider.onpointerup=()=>slider.blur()
    panel.append(controls)
  }
  return ()=>{unbind?.();controls?.remove();audio.dispose()}
}
