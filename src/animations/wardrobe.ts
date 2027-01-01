import type { Game } from '../engine/game.ts'
import { defaults } from './model.ts'

const key='road-to-d1:golfer:1'
export function wardrobe(host:HTMLElement,game:Game){
  const look={...defaults}
  const options={
    build:['Lean','Regular','Athletic'],skin:['Light','Tan','Brown','Deep','Bronze'],
    style:['Crop','Curls','Ponytail','Swept'],hair:['Black','Chestnut','Auburn','Blond'],
    hat:['White cap','Navy cap','No hat'],top:['Polo','Quarter zip'],
    color:['Evergreen','Navy','Cranberry','Ice','Violet','Gold'],
    bottom:['Khaki pants','Navy pants','Stone shorts','Navy shorts'],
    glove:['White','Black','No glove']
  }
  type Field=keyof typeof options
  const fields=Object.keys(options) as Field[]
  const names=['Build','Skin tone','Hairstyle','Hair color','Headwear','Shirt','Shirt color','Bottoms','Glove']
  let side=game.store.getState().golfer.handedness??'right'
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'{}')
    for(const f of fields)if(Number.isInteger(saved[f])&&options[f][saved[f]])look[f]=saved[f]
    if(Number.isInteger(saved.height)&&saved.height>=145&&saved.height<=198)look.height=saved.height
    if(!game.store.getState().golfer.handedness&&['left','right'].includes(saved.side)&&game.setHandedness(saved.side))side=saved.side
  }catch{}
  const profile=game.store.getState().golfer.appearance
  if(profile){
    look.height=profile.heightCm
    look.skin=[0,1,2,4,3][profile.skin]??1
    look.color=[0,1,2,5,3][profile.shirt]??0
  }
  const panel=document.createElement('aside')
  panel.className='player-kit'
  panel.hidden=true
  panel.innerHTML=`<style>
  .d1 .player-kit{position:absolute;z-index:7;right:var(--edge);top:var(--edge);background:#071d2ef7;border:1px solid #ffffff36;border-top:3px solid #eec579;border-radius:6px;width:min(252px,40vw);padding:14px;color:#fff;max-height:calc(100% - 2 * var(--edge));overflow:auto;box-sizing:border-box;box-shadow:0 12px 36px #03142246}
  .d1 .player-kit header{display:flex;align-items:center;justify-content:space-between;color:#ffdf95;font-size:12px;letter-spacing:1.6px;font-weight:700;margin-bottom:10px}
  .d1 .player-kit label{display:flex;justify-content:space-between;align-items:center;gap:5px;font-size:12px;margin-top:7px}
  .player-kit select,.player-kit input{width:56%;min-width:0;font:inherit;padding:5px 4px;border:1px solid #ffffff21;background:#163548;color:white;border-radius:4px;accent-color:#eec579}
  .d1 .player-kit button{background:#146958;border-radius:4px;padding:7px 11px;font-size:12px;font-weight:bold}
  .d1:has(.player-kit:not([hidden]))>:not(.course-scene):not(dialog),.d1:has(.player-kit:not([hidden])) .lens{visibility:hidden}
  .d1:has(.course-scene[data-birdie]) dialog[open]{visibility:hidden;pointer-events:none}
  .d1:has(.course-scene[data-birdie]) dialog::backdrop{background:transparent;backdrop-filter:none}
  @media(max-width:620px){
    .d1 .player-kit{top:auto;bottom:6px;left:6px;width:calc(100% - 12px);padding:9px;max-height:38%;grid-template-columns:1fr 1fr;gap:6px 12px}
    .d1 .player-kit:not([hidden]){display:grid}
    .d1 .player-kit header{grid-column:span 2;margin:0}
    .d1 .player-kit label{font-size:11px;margin:0}
  }
  </style><header>TOURNAMENT KIT<button type="button">Done</button></header>
  <label>Plays<select name="hand"><option value="right">Right-handed</option><option value="left">Left-handed</option></select></label>
  <label><span>Height <output></output></span><input type="range" min="145" max="198" value="${look.height}"></label>
  ${fields.map((f,i)=>'<label>'+names[i]+'<select name="'+f+'">'+options[f].map((s,j)=>'<option '+(j===look[f]?'selected':'')+'>'+s+'</option>').join('')+'</select></label>').join('')}`
  host.append(panel)
  const hand=panel.querySelector('select')!
  hand.value=side
  const height=panel.querySelector('input')!
  if(profile){
    hand.disabled=height.disabled=true
    for(const field of panel.querySelectorAll('select[name=skin],select[name=color]'))
      field.setAttribute('disabled','')
  }
  const measure=()=>{panel.querySelector('output')!.value=look.height+' cm'}
  measure()
  let dirty=false
  function save(){
    if(profile)return
    try{localStorage.setItem(key,JSON.stringify({...look,side}))}catch{}
  }
  panel.oninput=e=>{
    if(e.target===height){look.height=height.valueAsNumber;measure();save()}
  }
  panel.onchange=e=>{
    const target=e.target as HTMLSelectElement
    if(target===hand){
      const next=hand.value==='left'?'left':'right'
      if(game.setHandedness(next))side=next
      hand.value=side
    }else if(fields.includes(target.name as Field)){
      look[target.name as Field]=target.selectedIndex
      dirty=true
    }
    save()
  }
  panel.onpointerdown=e=>e.stopPropagation()
  const close=()=>{panel.hidden=true}
  function toggle(){
    const s=game.store.getState()
    if(s.phase!=='ready'||s.swing.stage!=='idle'||document.querySelector('dialog[open]'))return
    hand.value=s.golfer.handedness??'right'
    panel.hidden=!panel.hidden
  }
  panel.querySelector('button')!.onclick=close
  function keydown(e:KeyboardEvent){
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(!panel.hidden&&e.code==='KeyP'){
      if(!e.repeat)toggle()
      e.stopImmediatePropagation()
    }else if(!panel.hidden){
      if(e.code==='Escape')close()
      e.stopImmediatePropagation()
      if(e.code==='Space'&&e.target===document.body)e.preventDefault()
    }
  }
  window.addEventListener('keydown',keydown,true)
  return {look,toggle,close,get visible(){return !panel.hidden},changed(){const result=dirty;dirty=false;return result},
    dispose(){panel.remove();window.removeEventListener('keydown',keydown,true)}}
}
