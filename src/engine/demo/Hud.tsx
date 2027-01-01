import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { createGame, type Game } from '../game.ts'
import { bestScore } from '../records.ts'
import { DEG, FOOT, YARD, bearing, display, distance } from '../../shared/units.ts'
import { mountView } from './view.ts'
import { bindSwingInput } from '../swingInput.ts'
import { StrikeFeedback, SwingMeterView } from './Meter.tsx'
import { ShotPanel } from './ShotPanel.tsx'
import { drills, practiceCourse, type Drill } from './drills.ts'
import { center, width, bunkers, length } from './fixture.ts'
import './style.css'

const paths={
  flag:'M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  wind:'M3 8h10a3 3 0 1 0-3-3 M2 12h17a3 3 0 1 0-3-3 M4 16h9a3 3 0 1 1-3 3',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  aim:'M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M11 12h2',
  ball:'M4 9a8 8 0 1 0 16 0 8 8 0 1 0-16 0M7 19h10m-5 0v4m0-10 1-.3m2-2 .4-.9',
  club:'M5 20L17 2m-12 18Q1 18 4 16l8 2q3 4-1 4zM13 7l3 2'
}
function Icon({name}:{name:keyof typeof paths}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]}/></svg>
}
const my=(s:number)=>248-s/length*220
const bank=(sign:number)=> Array.from({length:41},(_,i)=>{
  const s=14+i*(length-15)/40
  return [52+(center(s)+width(s)*sign)*1.27,my(s)].join(',')
})
const outline=[...bank(1),...bank(-1).reverse()].join(' ')
function MapView({game}:{game:Game}) {
  const {ball,estimate,phase}=useStore(game.store)
  const spot=estimate.carry?estimate.landing:estimate.finish
  const sx=52+spot.x*1.27, sy=my(-spot.z)
  const x=52+ball.position.x*1.27,y=my(-ball.position.z)
  return <svg className="map glass" viewBox="0 0 104 270" aria-label="Hole overview">
    <defs><pattern id="stripes" width="12" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)">
      <rect width="12" height="16" fill="#80bf63"/><rect width="12" height="8" fill="#8dca69"/>
    </pattern></defs>
    <polygon points={outline} stroke="#477f51" strokeWidth="15" strokeLinejoin="round"/>
    <polygon points={outline} fill="url(#stripes)"/>
    <ellipse cx={52+28*1.27} cy={my(222)} rx="12.7" ry={36*220/length} fill="#4386b3"/>
    <ellipse cx="52" cy="28" rx="18" ry="13" fill="#b3da72" stroke="#528a4c" strokeWidth="3"/>
    {bunkers.map(([a,b,w,h])=><ellipse key={b} cx={52+a*1.27} cy={my(b)} rx={w} ry={h*.7} fill="#fbe3ad"/>)}
    <rect x="43" y="243" width="18" height="11" rx="3" fill="#83bd53"/>
    <path d="M52 28V9" stroke="white" strokeWidth="1.8"/><path d="M53 8l13 4-13 5" fill="#ff5839"/>
    {phase==='ready' && <>
      <path d={`M${x} ${y}L${sx} ${sy}`} stroke="white" strokeWidth="1.6" strokeDasharray="4 4"/>
      <ellipse cx={sx} cy={sy} rx={Math.max(3,estimate.dispersion.lateral*1.27)}
        ry={Math.max(3,estimate.dispersion.longitudinal*220/length)} stroke="#fff" fill="#ffffff40"/>
    </>}
    <circle cx={x} cy={y} r="5" stroke="#204637" strokeWidth="2" fill="white"/>
  </svg>
}

function scoreName(n:number) {
  return ({'-3':'Albatross','-2':'Eagle','-1':'Birdie','0':'Par','1':'Bogey','2':'Double bogey'} as Record<string,string>)[n] ?? (n>0?'+'+n:n)
}

export function Hud({game:initial}:{game:Game}) {
  const [game,setGame]=useState(initial)
  const [mode,setMode]=useState<Drill>('course')
  function switchMode(next:Drill) {
    const {golfer,weather,putting}=game.store.getState()
    const nextGame=next==='course'?initial:createGame(practiceCourse(next),golfer,0,weather)
    nextGame.setHandedness(golfer.handedness??'right')
    nextGame.setPutting(putting)
    setGame(nextGame)
    setMode(next)
  }
  return <Match key={mode} game={game} mode={mode} switchMode={switchMode}/>
}

function Match({game,mode,switchMode}:{game:Game;mode:Drill;switchMode:(mode:Drill)=>void}) {
  const root=useRef<HTMLElement>(null)
  const host=useRef<HTMLDivElement>(null)
  const pin=useRef<HTMLDivElement>(null)
  const [best,setBest]=useState<number>()
  const [offline,setOffline]=useState(false)
  const [error,setError]=useState(false)
  const s=useStore(game.store)
  const {course,hole,ball,shot,phase,strokes,lastShot,swing}=s
  const bag=s.golfer.clubs
  const club=bag.find(c=>c.id===shot.clubId)!
  const putt=club.kind==='putter'
  const ready=phase==='ready'
  const aiming=ready && swing.stage==='idle'
  const leftHanded=s.golfer.handedness==='left'
  const strike=swing.strike ?? lastShot?.strike
  const action=!ready?'In play':aiming?(putt?'Putt':'Swing'):swing.stage==='backswing'?'Lock power':'Strike'
  const left=distance(ball.position,hole.pin)
  const delta=shot.bearing-bearing(ball.position,hole.pin)
  const aim=Math.atan2(Math.sin(delta),Math.cos(delta))/DEG
  const adjust=(dir:number)=>game.configure({bearing:shot.bearing+dir*(putt?.1:.5)*DEG})
  const cycle=(dir:number)=>game.configure({clubId:bag[(bag.indexOf(club)+dir+bag.length)%bag.length].id})
  useEffect(()=>{
    const save=(n?:number)=>bestScore(course.id+'/'+hole.id,n).then(setBest).catch(()=>setOffline(true))
    save()
    return game.on('holeCompleted',e=>save(e.strokes))
  },[course,hole,game])
  useEffect(()=>{
    try {return mountView(game,host.current!,pin.current!)}
    catch(err) {console.error(err); setError(true)}
  },[game])
  useEffect(()=>{
    if(root.current && !error) return bindSwingInput(game,root.current)
  },[game,error])
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(e.ctrlKey || e.metaKey || e.altKey || !aiming || root.current?.querySelector('dialog[open]')) return
      if(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
      const step=putt?FOOT/2:YARD
      switch(e.code) {
        case 'KeyA': case 'ArrowLeft': adjust(-1); break
        case 'KeyD': case 'ArrowRight': adjust(1); break
        case 'KeyQ': if(!e.repeat) cycle(-1); break
        case 'KeyE': if(!e.repeat) cycle(1); break
        case 'ArrowUp': case 'KeyW': game.targetDistance(s.estimate.targetDistance+step); break
        case 'ArrowDown': case 'KeyS': game.targetDistance(s.estimate.targetDistance-step); break
        case 'KeyZ': case 'KeyX':
          if(!putt) game.configure({shape:Math.round((shot.shape??0)*10+(e.code==='KeyX'?1:-1))/10})
          break
        case 'KeyC': if(!e.repeat) game.cycleShot(); break
        case 'KeyR': if(!e.repeat) game.resetAim(); break
        default: return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  if(error) return <main>3D rendering unavailable. Enable WebGL 2 and reload this page.</main>
  return <main ref={root}>
    <div ref={host} className="scene" data-swing=""/>
    <section className="brand glass">
      <div className="word"><svg width="40" height="30" viewBox="0 0 40 30" fill="currentColor" aria-hidden><path d="M1 26L14 6l5 8-3 5-2-4-7 11zm10 0L26 3l14 23H20l4-6h6l-4-7-8 13z"/></svg><b>ROAD TO <em>D1</em></b></div>
      <select className="drills" aria-label="Practice mode" disabled={!aiming && phase!=='complete'} value={mode}
        onChange={e=>switchMode(e.target.value as Drill)}>
        {Object.entries(drills).map(([value,title])=><option key={value} value={value}>
          {value==='course'?(mode==='course'?course.name:'Play hole')+' · Par 4':title}
        </option>)}
      </select>
    </section>
    <section className="status glass">
      <div><small>Hole</small><strong>0{hole.number}</strong></div>
      <div><small>Par</small><strong>{hole.par}</strong></div>
      <div><small>{strokes||putt?'To pin':'Length'}</small><strong>{strokes||putt?display(left,putt||left<14):Math.round(hole.length/YARD)+' yd'}</strong></div>
      <div><small>{phase==='complete'?'Score':'Shot'}</small><strong className="lime">{strokes+Number(ready)}</strong></div>
    </section>
    <div className="actions">
      <div className="glass wind"><Icon name="wind"/> Calm</div>
      <button className="glass hand" disabled={!aiming}
        aria-label="Left-handed swing" aria-pressed={leftHanded}
        title={leftHanded?'Left-handed · Change to right':'Right-handed · Change to left'}
        onClick={()=>game.setHandedness(leftHanded?'right':'left')}>{leftHanded?'LH':'RH'}</button>
      <button className="glass reset" title="Restart hole" aria-label="Restart hole" onClick={game.restart}><Icon name="reset"/></button>
    </div>
    <div className="pin" ref={pin}><div className="glass"><Icon name="flag"/>{display(left)}</div><span/></div>
    <MapView game={game}/>
    {phase==='complete'?<section className="finish glass" role="status">
      <small>{mode==='course'?'Hole '+hole.number+' complete':drills[mode]}</small>
      <h1>{mode==='course'?scoreName(strokes-hole.par):strokes===1?'One putt':'Holed'}</h1>
      {lastShot?.tapIn ? <strong>Automatic tap-in</strong> :
        lastShot?.cupOutcome==='edgeCatch' && <strong>Caught the edge</strong>}
      <p>{strokes} {strokes===1?'stroke':'strokes'} · {offline?'Save unavailable':'Personal best '+(best??'…')}</p>
      <button className="hit" onClick={game.restart}>Play again</button>
    </section>:<>
      {strike && (!ready || aiming) && <StrikeFeedback strike={strike} outcome={ready?lastShot?.cupOutcome:undefined}/>}
      {aiming && <ShotPanel game={game}/>}
      {ready && !aiming ?
      <section className="aim glass prompt" data-swing="">
        <strong>{swing.stage==='backswing'?(putt?'2 / 3   Set pace':'2 / 3   Lock power'):
          (putt?'3 / 3   Square the face':'3 / 3   Strike at zero')}</strong>
      </section> :
      <section className={!ready?"aim glass playing":left<4?"aim glass green":"aim glass"}>
        {ready?<><button aria-label="Aim left" onClick={()=>adjust(-1)}><Icon name="left"/></button>
        <button className="center" title="Aim at flag" onClick={()=>game.configure({bearing:bearing(ball.position,hole.pin)})}><Icon name="aim"/> {Math.abs(aim)<.01?(left<14?display(left,true)+' to pin':'Aim'):Math.abs(aim).toFixed(2)+'° '+(aim<0?'L':'R')}</button>
        <button aria-label="Aim right" onClick={()=>adjust(1)}><Icon name="right"/></button></>:<strong>{ball.motion==='roll'?'Rolling':'In play'} · {display(left)} to pin</strong>}
      </section>}
      <section className="deck glass">
        <div className="clubs">
          <button disabled={!aiming} aria-label="Previous club" title="Previous club (Q)" onClick={()=>cycle(-1)}><Icon name="left"/></button>
          <div><small><Icon name="club"/>{putt?'Roll':'Carry'} · {display(aiming?
            (putt?s.estimate.total:s.estimate.carry):(shot.puttRange??club.range)*swing.power,putt)}</small><strong>{club.name}</strong></div>
          <button disabled={!aiming} aria-label="Next club" title="Next club (E)" onClick={()=>cycle(1)}><Icon name="right"/></button>
        </div>
        <SwingMeterView state={s}/>
        <button className="hit" disabled={!ready} data-swing=""
          onClick={e=>{if(e.detail===0) game.swingClick()}}><Icon name="ball"/>{action}<kbd>Space</kbd></button>
      </section>
      <div className="lie glass">{ball.motion==='flight'?'Airborne':(ball.lie ?? ball.surface).replace(/[A-Z]/g,m=>' '+m)}</div>
    </>}
  </main>
}
