import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Report } from '../engine/demo/Report.tsx'
import type { ShotResult } from '../shared/index.ts'
import type { Game } from '../engine/game.ts'
import { shotTypes } from '../gameplay/planning.ts'
import { stance } from '../physics/stance.ts'
import type { GameState, ShotDifficulty, ShotType } from '../shared/index.ts'
import { FOOT, YARD } from '../shared/units.ts'
import './shotOptions.css'

export function DifficultyMenu({prefs,change}:{prefs:ShotDifficulty;change:(d:ShotDifficulty)=>void}){
  const presets=[['Assisted',false,false],['Standard',true,false],['Tour',true,true]] as const
  return <fieldset className="difficulty">
    <legend>Shot difficulty</legend>
    <div role="group" aria-label="Difficulty presets">
      {presets.map(([title,manualWind,unevenLies])=><button key={title}
        aria-pressed={manualWind===prefs.manualWind&&unevenLies===prefs.unevenLies}
        onClick={()=>change({manualWind,unevenLies})}>{title}</button>)}
    </div>
    <label className="line"><span>Read the wind
      <small>The blue arc and carry show calm air. Check the wind arrow before you aim.</small></span>
      <input type="checkbox" checked={prefs.manualWind} onChange={e=>change({manualWind:e.target.checked})}/></label>
    <label className="line"><span>Uneven lies
      <small>Side slopes move your shot downhill. Use the triangle to adjust your aim.</small></span>
      <input type="checkbox" checked={prefs.unevenLies} onChange={e=>change({unevenLies:e.target.checked})}/></label>
  </fieldset>
}

export function ShotReport({game,result,host}:{game:Game;result:ShotResult;host:HTMLElement|null}){
  const ref=useRef<HTMLDialogElement>(null)
  return <>
    <button className="read-report" aria-keyshortcuts="J" onClick={()=>ref.current?.showModal()}>Details <kbd>J</kbd></button>
    {host&&createPortal(<dialog ref={ref} className="plate scorecard shot-details" aria-label="Shot details">
      <Report game={game} result={result}/>
      <button onClick={()=>ref.current?.close()}>Back to hole</button>
    </dialog>,host)}
  </>
}

export function BoardDialog({children,close,leave}:{children:ReactNode;close:()=>void;leave:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} className="scorecard plate standings" aria-label="Leaderboard" onCancel={close}>
    <header><h2>Leaderboard</h2><button onClick={close} aria-label="Close leaderboard">&#215;</button></header>
    {children}
    <footer><button onClick={leave}>Return to career</button>
      <button className="primary" onClick={close} aria-keyshortcuts="L">Back to hole <kbd>L</kbd></button></footer>
  </dialog>
}

export function LieRead({state,game}:{state:GameState;game:Game}){
  const {ball,golfer,shot,hole,conditions}=state
  const club=golfer.clubs.find(c=>c.id===shot.clubId)!
  if(club.kind==='putter'){
    const g=game.readGreen(ball.position).gradient
    const cross=g.x*Math.cos(shot.bearing)+g.z*Math.sin(shot.bearing)
    return <div><small>Break</small><b>{Math.abs(cross)<.0005?'Level':cross>0?'Left':'Right'}</b>
      <span>{Math.abs(100*cross).toFixed(1)}%</span></div>
  }
  const {offset,above,grade,aim}=stance(hole.terrain,ball.position,shot.bearing,golfer.handedness??'right',club)
  if(!conditions.unevenLies||!offset)return <div><small>Preview</small>
    <b>{conditions.manualWind?'Still air':'Wind'}</b><span>{conditions.manualWind?'Aim for wind':'Included'}</span></div>
  return <div className="lie-read" title={'Ball '+(above?'above':'below')+' feet, '+Math.abs(100*grade).toFixed(1)+'% slope'}>
    <small>{above?'Above':'Below'} feet</small>
    <b><svg viewBox="0 0 26 16" width="23" height="15" aria-hidden="true">
      <path d={offset>0?'M1 3L25 15H1Z':'M25 3L1 15H25Z'} fill="currentColor"/>
    </svg> {Math.abs(grade*100).toFixed(0)}%</b>
    <span>Aim {aim}</span>
  </div>
}

const values=Array.from({length:21},(_,i)=>i-10)
const names:Record<ShotType,string>={normal:'Normal',knockdown:'Knockdown',punch:'Punch',stinger:'Stinger',
  chip:'Chip',pitch:'Pitch',flop:'Flop',explosion:'Bunker',putt:'Putt'}

function targetValue({swing,estimate}:GameState){
  return swing.shotType==='putt'?Math.round(estimate.total/FOOT*10)/10:Math.round(estimate.carry/YARD)
}

export function stepTarget(game:Game,dir:1|-1){
  const state=game.store.getState()
  const putt=state.swing.shotType==='putt'
  const current=targetValue(state)
  if(putt) game.targetDistance(Math.max(.2,current+dir*.5)*FOOT)
  else game.targetDistance(Math.max(1,current+dir)*YARD,'carry')
}

export function ShotBar({game,state}:{game:Game;state:GameState}){
  const {swing,shot,putting}=state
  const locked=swing.stage!=='idle'
  const putt=swing.shotType==='putt'
  const target=targetValue(state)
  function step(dir:1|-1){
    const key=dir<0?'S':'W'
    const label=dir<0?'Shorter target':'Longer target'
    return <button type="button" aria-label={label} aria-keyshortcuts={key} title={label+' ('+key+')'}
      disabled={locked || (dir<0&&target<=(putt?.2:1))} onClick={e=>{e.currentTarget.blur();stepTarget(game,dir)}}>
      {dir<0?'\u2212':'+'}
    </button>
  }
  function intent(key:'shape'|'trajectory'|'backspin',title:string,low:string,mid:string,high:string){
    return <label>{title}{key==='shape'&&<kbd>Z/X</kbd>}
      <select aria-label={title} value={Math.round((shot[key]??0)*10)} disabled={locked}
        onChange={e=>{game.configure({[key]:Number(e.target.value)/10});e.target.blur()}}>
        {values.map(n=><option key={n} value={n}>{n===0?mid:(n<0?low:high)+' '+Math.abs(n)*10+'%'}</option>)}
      </select>
    </label>
  }
  return <div className="shot-bar" role="group" aria-label="Shot setup">
    <label>Shot <kbd>C</kbd><select aria-label="Shot type" disabled={locked} value={swing.shotType}
      onChange={e=>{game.changeType(e.target.value as ShotType);e.target.blur()}}>
      {shotTypes.map(t=><option key={t} value={t}>{names[t]}</option>)}</select></label>
    <div className="target-step" role="group" aria-label={putt?'Putt distance':'Target carry'}
      title={putt?'Putt distance in feet':'Carry to first landing in yards'}>
      Target <kbd>S/W</kbd>
      <div>{step(-1)}<output>{target}{putt?' ft':' yd'}</output>{step(1)}</div>
    </div>
    {putt?<>
      <label>Green speed<select aria-label="Green speed" value={putting.stimp} disabled={locked}
        onChange={e=>{game.setPutting({stimp:+e.target.value});e.target.blur()}}>
        {Array.from({length:13},(_,i)=>8+i/2).map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Tap-in<button disabled={locked} aria-pressed={putting.autoTapIn} onClick={e=>{
        e.currentTarget.blur();game.setPutting({autoTapIn:!putting.autoTapIn})
      }}>{putting.autoTapIn?'Auto 2 ft':'Off'}</button></label>
    </>:<>
      {intent('shape','Shape','Draw','Straight','Fade')}
      {intent('trajectory','Flight','Low','Stock','High')}
      {intent('backspin','Backspin','Less','Stock','More')}
    </>}
  </div>
}
