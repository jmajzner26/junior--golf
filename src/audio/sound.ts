import type { Game } from '../engine/game.ts'
import { choices,clubSound,shotLevel,waveform,type Sound } from './strikes.ts'

const key='road-to-d1:sound:1'
let volume=65
try {
  const value=localStorage.getItem(key)
  if(value!==null && /^\d{1,3}$/.test(value) && +value<=100)volume=+value
} catch { /* Keep the session volume if browser storage is disabled. */ }

export function createSound(){
  let context:AudioContext|undefined
  let gain:GainNode|undefined
  let current:AudioBufferSourceNode|undefined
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
  function play(sound:Sound,level=1){
    const buffer=prepare(sound)
    if(!buffer||!context||!gain)return
    try{
      current?.stop()
      const source=context.createBufferSource()
      const trim=context.createGain()
      trim.gain.value=level
      source.buffer=buffer
      source.playbackRate.value=.96+.04*level
      source.connect(trim).connect(gain)
      source.onended=()=>{
        source.disconnect()
        trim.disconnect()
        if(source===current)current=undefined
      }
      source.start()
      current=source
    }catch{ /* Ignore transient output device failures. */ }
  }
  function setVolume(value:number){
    if(!Number.isFinite(value))return
    volume=Math.max(0,Math.min(100,Math.round(value)))
    if(context&&gain)gain.gain.setTargetAtTime(volume/100,context.currentTime,.005)
    if(!volume)current?.stop()
    try{localStorage.setItem(key,String(volume))}catch{ /* Session only. */ }
  }
  function dispose(){
    closed=true
    current?.stop()
    gain?.disconnect()
    buffers.clear()
    if(context)void context.close().catch(()=>{})
  }
  return {prepare,play,setVolume,dispose}
}

// Warm up on the first click so the third click only starts a cached buffer.
// The engine emits shotStarted once, including on shots with skipped flight.
export function bindShots(game:Game,audio:Pick<ReturnType<typeof createSound>,'prepare'|'play'>){
  const club=(id:string)=>game.store.getState().golfer.clubs.find(c=>c.id===id)
  const warm=game.on('backswing',()=>{
    const selected=club(game.store.getState().shot.clubId)
    if(selected)audio.prepare(clubSound(selected))
  })
  const hit=game.on('shotStarted',input=>{
    const selected=club(input.clubId)
    if(selected)audio.play(clubSound(selected),shotLevel(input))
  })
  return ()=>{warm();hit()}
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
      button.onclick=()=>{audio.play(sound);button.blur()}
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
