import { styles,styleOf } from '../data/playStyles.ts'
import './playStyles.css'
import { useState } from 'react'
import { colors,firstYear,skinTones,states } from '../data/career.ts'
import { previewGolfer,type Profile } from '../career/season.ts'
import { Avatar } from './ClubArt.tsx'

export function NewGolfer({create,back,left,available}:{
  create:(p:Profile,slot:number)=>void;back:()=>void;left:boolean;available:number[]
}){
  const [slot,setSlot]=useState(available[0])
  const [p,set]=useState<Profile>({first:'',last:'',town:'New York',state:'NY',age:14,
    hand:left?'left':'right',height:66,graduation:firstYear+4,skin:1,shirt:0,
    handicap:18,archetype:'Bomber'})
  const preview=previewGolfer(p),chosen=styleOf(p.archetype)
  function field(k:'first'|'last'|'town',name:string){
    return <label>{name}<input required maxLength={26} value={p[k]} onChange={e=>set({...p,[k]:e.target.value})}/></label>
  }
  function select(k:keyof Profile,label:string,options:readonly (number|string)[],format?:(v:string|number)=>string) {
    return <label>{label}<select value={p[k]} onChange={e=>{
      const value=typeof p[k]==='number'?+e.target.value:e.target.value
      set({...p,[k]:value,...(k==='age'?{graduation:firstYear+18-Number(value)}:{})})
    }}>{options.map(v=><option value={v} key={v}>{format?format(v):v}</option>)}</select></label>
  }
  const valid=p.first.trim() && p.last.trim() && p.town.trim()
  return <form className="create" onSubmit={e=>{
    e.preventDefault()
    if(valid)create({...p,first:p.first.trim(),last:p.last.trim(),town:p.town.trim()},slot)
  }}>
    <aside><small>Road to D1 · Class of {p.graduation}</small>
      <Avatar profile={p}/><h2>{p.first||'New'} {p.last||'golfer'}</h2>
      <p>{p.town}, {p.state} · Age {p.age}</p>
      <div className="line"><span>Overall</span><b>{Math.round(preview.overall)}</b></div>
      <div className="line"><span>Swing speed</span><b>{preview.speed} mph</b></div>
      <div className="line"><span>Archetype</span><b>{p.archetype}</b></div>
    </aside>
    <section><h1>New career</h1><div className="fields">
      {field('first','First name')}{field('last','Last name')}
      {field('town','Hometown')}{select('state','State',states)}
      {select('age','Age',[12,13,14,15,16])}
      {select('graduation','Graduation year',[17,18,19].map(n=>firstYear+n-p.age))}
      {select('hand','Handedness',['left','right'],v=>v==='left'?'Left':'Right')}
      {select('height','Height',Array.from({length:33},(_,i)=>48+i),n=>Math.floor(+n/12)+' ft '+(+n%12)+' in')}
      <div>Starting handicap <b>18.0</b></div>
      <label>Save slot<select value={slot} onChange={e=>setSlot(+e.target.value)}>{available.map(n=><option key={n} value={n}>Slot {n}</option>)}</select></label>
      {(['skin','shirt'] as const).map(k=><div key={k}>{k==='skin'?'Skin tone':'Polo color'}
        <div className="swatches">{(k==='skin'?skinTones:colors).map((color,i)=>
          <button type="button" aria-label={k+' '+(i+1)} aria-pressed={p[k]===i} key={color}
            style={{background:color}} onClick={()=>set({...p,[k]:i})}/>)}</div></div>)}
    </div>
    <fieldset className="style-choice">
      <legend>Choose your archetype</legend>
      <div className="styles">{styles.map((style,i)=><button type="button" key={style.name}
        aria-pressed={style===chosen} onClick={()=>set({...p,archetype:style.name})}>
        <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={[
            'M14 2 4 14h7l-1 8 10-13h-7z',
            'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM19 2v6m-3-3h6',
            'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M2 12h5m10 0h5M12 2v5m0 10v5m0-10h.1',
            'M6 20V3l13 4-13 4M3 18q-4 4 7 4t5-4m3-3h1',
            'M3 20h18M5 15a7 7 0 1 1 14 0M7 11l4 4 7-8',
            'M4 20q-2-10 6-8t8-8M14 4h5v5M3 4l4 4m0-4L3 8m13 9 4 4m0-4-4 4'
          ][i]}/>
        </svg>
        <span><b>{style.name}</b><small>{style.tag}</small></span>
      </button>)}</div>
      <div className="style-detail" aria-live="polite">
        <strong>+12 {chosen.primary} · +6 {chosen.secondary}</strong>
        <small>{chosen.play} Train both skills 15% faster.</small>
      </div>
    </fieldset>
    <div className="actions"><button type="button" onClick={back}>Back</button>
      <button disabled={!valid} className="cta">Start career →</button></div></section>
  </form>
}
