import {useState} from 'react'
import {generateCourse,tees,pins} from '../world/generator.ts'
import {routings} from '../world/routings.ts'
import {createGame,type Game} from '../engine/game.ts'
import {advancedBag} from '../gameplay/bag.ts'
import {golfer} from '../engine/demo/fixture.ts'
import {YARD} from '../shared/units.ts'
import type {Preferences} from '../career/storage.ts'
import './panoramas.css'
import './courses.css'

export function CoursePicker({close,play,prefs}:{prefs:Preferences;close:()=>void;play:(game:Game)=>void}){
  const [selected,select]=useState(0),[tee,box]=useState(0),[pin,cup]=useState(1),[start,hole]=useState(0)
  const route=routings[selected],course=generateCourse(route,tee,pin),current=course.holes[start]
  function begin(){
    const player={...golfer,clubs:advancedBag(),handedness:prefs.left?'left' as const:'right' as const}
    play(createGame(course,player,start,prefs.wind?course.weather:{...course.weather,wind:{x:0,z:0}}))
  }
  return <main className="course-book">
    <div className="course-vista" aria-hidden="true">
      {routings.map(r=><div key={r.id} data-course={r.id} className={route.id===r.id?'active':''}/>)}
    </div>
    <section>
      <header><div><small>ROAD TO D1 &nbsp; / &nbsp; 18 HOLES</small><h1>Choose your course</h1></div>
        <button onClick={close}>Back to menu</button></header>
      <div className="course-showcase">
        <div className="venues">{routings.map((r,i)=>
          <button key={r.id} aria-pressed={i===selected} onClick={()=>select(i)}>
            <strong>{r.name}</strong><span>{r.setting}</span>
          </button>)}</div>
      </div>
      <div className="round-setup">
        <div className="facts">{[['Yards',course.yards.toLocaleString('en-US')],['Par',course.par],['Rating',course.rating.toFixed(1)],['Slope',course.slope]].map(([k,v])=>
          <div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
        <label>Tee box<select value={tee} onChange={e=>box(+e.target.value)}>{tees.map((s,i)=><option value={i} key={s}>{s}</option>)}</select></label>
        <label>Pin position<select value={pin} onChange={e=>cup(+e.target.value)}>{pins.map((s,i)=><option value={i} key={s}>{s}</option>)}</select></label>
      </div>
      <div className="routing-title"><strong>Starting hole</strong><span>{current.title} · Par {current.par} · {Math.round(current.length/YARD)} yd</span></div>
      <div className="routing">{course.holes.map((h,i)=>
        <button key={h.id} aria-label={'Start at hole '+h.number} title={h.title} aria-pressed={start===i} onClick={()=>hole(i)}>
          <b>{h.number}</b><span>{Math.round(h.length/YARD)} yd</span></button>)}</div>
      <footer><span>Play {start?'holes '+current.number+'–18':'all 18 holes'} · Fictional ratings</span>
        <button onClick={begin}>Tee off →</button></footer>
    </section>
  </main>
}
