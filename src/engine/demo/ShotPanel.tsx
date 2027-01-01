import { useState } from 'react'
import { useStore } from 'zustand'
import type { Game } from '../game.ts'
import type { ShotType } from '../../shared/index.ts'
import { FOOT, YARD, display } from '../../shared/units.ts'
import { shotTypes } from '../../gameplay/planning.ts'
import { Report } from './Report.tsx'

const names:Record<ShotType,string>={normal:'Normal',punch:'Punch',stinger:'Stinger',
  knockdown:'Knockdown',chip:'Chip',pitch:'Pitch',flop:'Flop',explosion:'Bunker explosion',putt:'Putt'}

export function ShotPanel({game}:{game:Game}) {
  const s=useStore(game.store)
  const {shot,swing,estimate:e,putting,lastShot}=s
  const [history,setHistory]=useState(false)
  const [expanded,setExpanded]=useState(false)
  const putt=swing.shotType==='putt'
  const increment=putt?FOOT/2:YARD
  const targetLabel=putt?(e.targetDistance/FOOT).toFixed(1)+' ft':display(e.targetDistance,false)
  const grade=game.readGreen(s.ball.position)
  const cross=grade.gradient.x*Math.cos(shot.bearing)+grade.gradient.z*Math.sin(shot.bearing)
  const side=cross>0?'Left':'Right'
  const stats=[
    ['Carry',display(e.carry,putt)],['Roll',display(e.rollout,putt)],
    ['Power',Math.round(e.requiredPower*100)+'%'],['Spread','±'+display(e.dispersion.lateral,putt)]
  ]
  function control(key:'shape'|'trajectory'|'backspin',title:string,low:string,high:string) {
    const value=Math.round(100*(shot[key]??0))
    return <label className="intent">
      <span>{title}<b>{value===0?(key==='shape'?'Straight':'Stock'):(value<0?low:high)+' '+Math.abs(value)+'%'}</b></span>
      <input type="range" aria-label={title} min="-100" max="100" step="10" value={value}
        onChange={event=>game.configure({[key]:Number(event.target.value)/100})}
        onPointerUp={event=>event.currentTarget.blur()}/>
    </label>
  }
  return <>
    <button className="glass open-plan" onClick={()=>setExpanded(!expanded)}>
      {expanded?'Close':names[swing.shotType]+' · '+targetLabel}
    </button>
    <aside className={'planner glass'+(expanded?' expanded':'')}>
      <div className="plan-tabs"><b>Shot setup</b>{lastShot &&
        <button onClick={()=>setHistory(!history)}>{history?'Back to setup':'Last shot'}</button>}</div>
      {history && lastShot ? <Report game={game} result={lastShot}/> : <>
        <select aria-label="Shot type" value={swing.shotType}
          onChange={event=>{game.changeType(event.target.value as ShotType);event.target.blur()}}>
          {shotTypes.map(type=><option key={type} value={type}>{names[type]}</option>)}
        </select>
        <div className="range-control">
          <button aria-label="Shorter target" onClick={()=>game.targetDistance(e.targetDistance-increment)}>−</button>
          <div><small>Target</small><b>{targetLabel}</b></div>
          <button aria-label="Longer target" onClick={()=>game.targetDistance(e.targetDistance+increment)}>+</button>
        </div>
        {!e.reachable && <small className="warning">Closest available distance</small>}
        <dl>{stats.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        {putt ? <>
          <div className="read"><span>Elevation</span><b>{e.elevation>0?'+':''}{(e.elevation/FOOT*12).toFixed(1)} in</b></div>
          <div className="read"><span>Side slope</span><b>{Math.abs(cross)<.0005?'None':side+' '+Math.abs(cross*100).toFixed(1)+'%'}</b></div>
          <label className="intent">
            <span>Green speed<b>Stimp {putting.stimp}</b></span>
            <input type="range" aria-label="Green speed" min="8" max="14" step=".5" value={putting.stimp}
              onChange={event=>game.setPutting({stimp:+event.target.value})}
              onPointerUp={event=>event.currentTarget.blur()}/>
          </label>
          <label className="tap"><input type="checkbox" checked={putting.autoTapIn}
            onChange={event=>{game.setPutting({autoTapIn:event.target.checked});event.target.blur()}}/>
            Auto tap-in within 2 ft</label>
        </> : <>
          {control('shape','Shape','Draw','Fade')}
          {control('trajectory','Flight','Low','High')}
          {control('backspin','Backspin','Less','More')}
        </>}
        <button className="reset-line" onClick={game.resetAim}>Reset aim <kbd>R</kbd></button>
      </>}
    </aside>
  </>
}

