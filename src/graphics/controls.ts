import { mountSound } from '../audio/sound.ts'
import type { CameraRig } from './camera.ts'
import type { Game } from '../engine/game.ts'

export function cameraControls(host:HTMLElement,rig:CameraRig,game:Game,openPlayer:()=>void=()=>{}){
  const root=document.createElement('div')
  root.className='lens'
  root.innerHTML=`<style>
  .d1 .lens{position:absolute;top:var(--edge);left:50%;transform:translateX(-50%);z-index:4;color:#fff;font-size:12px}
  .lens nav,.lens section{background:#071b2cf2;border:1px solid #ffffff29;border-radius:7px;box-shadow:0 4px 18px #00121e21}
  .lens nav{display:flex;align-items:center;padding:3px;gap:2px}
  .d1 .lens button{display:flex;align-items:center;justify-content:center;gap:6px;color:#e4edf0;height:31px;min-width:32px;padding:0 9px;font-weight:600;border-radius:4px}
  .d1 .lens button:hover,.d1 .lens [aria-pressed=true]{background:#155c50;color:#ffdf98}
  .d1 .lens kbd{display:inline-block;padding:1px 4px;border-color:#f8da853d;color:#ffdf98;font:600 10px monospace}
  .lens svg{width:16px;height:16px}
  .lens section{position:absolute;top:44px;width:238px;left:50%;transform:translateX(-50%);padding:13px 15px;max-height:65vh;overflow:auto}
  .lens section strong{font-size:11px;letter-spacing:1.6px;color:#ffda8b}
  .lens section label{display:flex;align-items:center;justify-content:space-between;margin-top:10px;gap:8px}
  .lens select{min-width:115px;background:#153446;color:white;border:1px solid #ffffff30;border-radius:4px;padding:5px;font:inherit}
  .lens input{accent-color:#e7be6d}
  .d1 .lens section input{width:16px;height:16px;margin:0}
  .d1 .lens small{text-transform:none;letter-spacing:0;font-weight:400;display:block;color:#b4ced4;font-size:11px;line-height:1.4;margin-top:11px}
  @media(max-width:1180px){.d1 .lens{left:auto;right:calc(var(--edge) + 49px);top:calc(var(--edge) + 85px);transform:none}.lens section{left:auto;right:0;transform:none}}
  @media(max-width:800px),(max-height:650px){.d1 .lens{top:68px;left:auto;right:calc(var(--edge) + 44px);transform:none}.lens section{left:auto;right:0;transform:none}}
  @media(max-width:680px){.d1 .lens{top:105px;right:50px}.lens nav span{display:none}.d1 .lens button{padding:0 6px}.lens section{max-height:54vh}}
  @media(max-width:1180px),(max-height:650px){
    .d1:has(.leave) .lens:not([data-camera="Overview"]){right:calc(var(--edge) + 117px)}
  }
  @media(max-width:900px){.d1 .lens nav span{display:none}.d1 .lens button{padding:0 6px}}
  @media(max-width:680px){.d1:has(.leave) .lens:not([data-camera="Overview"]){right:112px}}
  .d1:has(.lens[data-camera="Overview"])>:is(.swing-dial,.hole-map,.controls,.last-shot,.pin-tag){visibility:hidden}
  .d1 .course-scene:has(.lens[data-camera="Overview"]):before{content:"";z-index:1;pointer-events:none;position:absolute;inset:0;background:linear-gradient(0deg,#061e29ed 0%,#06232099 17%,transparent 38%,transparent 62%,#09242299 83%,#061e29ed);animation:mapFade .8s ease}
  .d1 .lens .mapInfo{display:none}
  .d1 .lens[data-camera="Overview"] .mapInfo{display:flex;align-items:center;gap:16px;position:fixed;bottom:22px;left:50%;transform:translateX(-50%);font-weight:600;color:white;white-space:nowrap;letter-spacing:.5px;font-size:11px;pointer-events:none}
  .d1 .lens .mapInfo b{color:#ffdc91}
  .d1 .lens[data-camera="Overview"]{left:0;right:0;top:0;bottom:0;pointer-events:none;transform:none}
  .d1 .lens[data-camera="Overview"] nav{position:absolute;left:50%;bottom:52px;transform:translateX(-50%);pointer-events:auto}
  .d1 .lens[data-camera="Overview"] section{position:absolute;left:50%;right:auto;transform:translateX(-50%);top:auto;bottom:98px;pointer-events:auto}
  @media(max-aspect-ratio:118/100){
    .d1 .course-scene:has(.lens[data-camera="Overview"]):before{background:linear-gradient(90deg,#061e29ed,#06232077 18%,transparent 36%,transparent 64%,#06232077 82%,#061e29ed)}
    .d1 .lens[data-camera="Overview"] nav{bottom:9px}
    .d1 .lens[data-camera="Overview"] .mapInfo{display:none}
  }
  @keyframes mapFade{from{opacity:0}to{opacity:1}}
  </style><div class="mapInfo"><b>HOLE OVERVIEW</b><span>● Ball</span><b>◎ Target</b><span>M to return</span></div><nav aria-label="Camera views">
  <button title="Sky View (V)" aria-label="Sky View" aria-keyshortcuts="V"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M2 15l10 5 10-5M2 11l10 5 10-5M7 8l5-5 5 5M12 3v9"/></svg><kbd>V</kbd><span>Sky View</span></button>
  <button title="Inspect landing area (F)" aria-label="Target inspection"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M5 20V3l13 4-13 5M2 21h6"/></svg><kbd>F</kbd><span>Target</span></button>
  <button title="Entire hole (M)" aria-label="Course overview"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/></svg><kbd>M</kbd><span>Map</span></button>
  <button title="Broadcast coverage (B)" aria-label="Broadcast camera"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M3 6h13v12H3zM16 10l5-3v10l-5-3"/></svg><kbd>B</kbd><span>TV</span></button>
  <button title="Graphics and sound (G)" aria-label="Graphics and sound settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M4 7h9m4 0h3M4 17h3m4 0h9M13 5v4h4V5zM7 15v4h4v-4z"/></svg><kbd>G</kbd><span>Graphics</span></button>
  <button title="Customize golfer (P)" aria-label="Customize golfer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M7 20H3v-2a6 6 0 0 1 6-5h6a6 6 0 0 1 6 5v2h-4M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M7 6h12"/></svg><kbd>P</kbd><span>Golfer</span></button></nav>
  <section hidden><strong>COURSE VIEW</strong>
  <label>Graphics<select><option>Low</option><option>Medium</option><option selected>High</option><option>Ultra</option></select></label>
  <label>Sunlight<select><option>Morning</option><option selected>Afternoon</option><option>Evening</option></select></label>
  <label>Sky<select><option>Match</option><option>Clear</option><option>Overcast</option><option>Rain</option></select></label>
  <label>Autumn foliage<input type="checkbox"></label>
  <label>Green grid<input type="checkbox" checked></label>
  <label>Shot tracer<input type="checkbox" checked></label>
  <small>Sky and light affect appearance only. TV follows your next shot. V for Sky View, F for Target, M for Overview. Esc returns to play.</small></section>`
  host.append(root)
  const buttons=Array.from(root.querySelectorAll('button'))
  const shortcuts=buttons.map(button=>{
    const key=button.querySelector('kbd')!.textContent!
    button.setAttribute('aria-keyshortcuts',key)
    return 'Key'+key
  })
  const panel=root.querySelector('section')!
  const [quality,light,sky]=root.querySelectorAll('select')
  const [fall,grid,tracer]=root.querySelectorAll('input')
  const stopSound=mountSound(panel,game)
  const key='road-to-d1:view:1'
  const options=[quality,light,sky,fall,grid,tracer]
  try{
    const stored=JSON.parse(localStorage.getItem(key)??'null')
    if(Array.isArray(stored))options.forEach((el,i)=>{
      if(el instanceof HTMLSelectElement){if(el.options[stored[i]])el.selectedIndex=stored[i]}
      else el.checked=stored[i]??el.checked
    })
  }catch{ /* Storage is optional. */ }
  root.onchange=()=>{
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
    try{localStorage.setItem(key,JSON.stringify(options.map(el=>el instanceof HTMLSelectElement?el.selectedIndex:el.checked)))}catch{}
  }
  const actions=['sky','target','overview','broadcast','settings','golfer','play'] as const
  let previous=''
  function sync(){
    const next=[rig.view,rig.broadcast,panel.hidden,rig.mode].join()
    if(next===previous)return
    previous=next
    root.dataset.camera=rig.mode
    const active=[rig.view==='sky',rig.view==='target',rig.view==='overview',rig.broadcast,!panel.hidden]
    buttons.forEach((btn,i)=>i<active.length&&btn.setAttribute('aria-pressed',String(active[i])))
    buttons[0].title=rig.view==='sky'?'Return to ball (V)':'Sky View (V)'
  }
  function choose(action:typeof actions[number]){
    const s=game.store.getState()
    if(s.phase==='complete')return
    if(action==='golfer'){panel.hidden=true;rig.view='play';openPlayer()}
    else if(action==='settings')panel.hidden=!panel.hidden
    else{
      panel.hidden=true
      if(action==='broadcast')rig.broadcast=!rig.broadcast
      else if(s.phase==='ready'&&s.swing.stage==='idle'){
        rig.view=rig.view===action?'play':action
      }
    }
    sync()
  }
  buttons.forEach((button,i)=>button.onclick=()=>{choose(actions[i]);button.blur()})
  root.onpointerdown=e=>e.stopPropagation()
  const keyboard=(e:KeyboardEvent)=>{
    if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return
    if(e.target instanceof Element && e.target.closest('.club-audio') && e.code!=='Escape'){
      e.stopImmediatePropagation()
      return
    }
    if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement&&root.contains(e.target)){
      e.stopImmediatePropagation()
      if(e.code==='Escape')choose('play')
      return
    }
    if(e.code==='Space'&&!panel.hidden){
      e.preventDefault()
      choose('play')
      return
    }
    const i=e.code==='Escape'?shortcuts.length:shortcuts.indexOf(e.code)
    if(i>=0&&!e.repeat)choose(actions[i])
    if(e.code==='Space'||e.code==='KeyI'||e.code==='KeyJ'){panel.hidden=true;rig.view='play'}
  }
  window.addEventListener('keydown',keyboard,true)
  return {quality,light,sky,fall,grid,tracer,sync,dispose(){
    window.removeEventListener('keydown',keyboard,true)
    stopSound()
    root.remove()
  }}
}
