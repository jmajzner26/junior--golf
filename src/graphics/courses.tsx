import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {generateCourse,tees,pins} from '../world/generator.ts'
import {routings} from '../world/routings.ts'
import {createGame,type Game} from '../engine/game.ts'
import {advancedBag} from '../gameplay/bag.ts'
import {golfer} from '../engine/demo/fixture.ts'
import {YARD} from '../shared/units.ts'
import {loadPrefs} from '../career/storage.ts'
import {Hud} from '../ui/Hud.tsx'
import type {mountView} from './view.ts'
import './courses.css'

function Landscape({i}:{i:number}){
  const coast=i===1,palm=i===2,ridge=i===3
  const turf=['#81a646','#c3ac64','#61ae64','#739950'][i]
  return <svg viewBox="0 0 260 112" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <rect width="260" height="112" fill={['#a6d9eb','#94c5d0','#91dbe1','#bbcfdf'][i]}/>
    <circle cx="189" cy="28" r="15" fill="#fff5ce"/>
    <path d="M0 51Q57 25 118 52T260 41V85H0" fill="#77998b"/>
    {ridge&&<><path d="M0 64L53 24 78 42 116 5 166 57 226 25 260 57V82H0" fill="#476274"/>
      <path d="M86 34L116 5 146 36 120 21 114 26 106 22" fill="#f6f6ed"/></>}
    {(coast||palm)&&<path d="M0 47H260V87H0" fill="#438ea3"/>}
    <path d="M0 46Q45 37 97 61T260 51V112H0" fill={turf}/>
    <path d="M0 69Q36 50 111 70T260 61V112H0" fill={coast?'#a59453':'#477748'}/>
    <path d="M18 112Q49 89 124 93C207 94 87 68 159 65Q135 73 189 86T179 112" fill={coast?'#a6af5d':'#91b951'}/>
    <path d="M134 66Q169 56 193 66Q171 72 134 66" fill="#bcd979"/>
    <path d="M167 66V40" stroke="#f8f7db" strokeWidth="1.6"/><path d="M168 40L184 45 168 49" fill="#c84126"/>
    <path d="M185 76Q204 66 221 75T185 76M67 105Q72 95 103 99T67 105" fill="#f8dfab"/>
    {coast?<><path d="M33 60L37 23H46L51 60" fill="#fff6db"/><path d="M34 22L41 15 49 22V29H34M35 37H48V45H35" fill="#af472e"/></>:
    [9,35,64,232,250].map((x,k)=><g key={x} transform={'translate('+x+' '+(78+k%2*15)+') scale('+(k===1||k===4?1.2:.82)+')'}>
      {palm?<><path d="M0 0Q-5 -24 3 -51" fill="none" stroke="#534b37" strokeWidth="4"/>
        {[0,43,85,140,206,268].map(a=><path key={a} d="M3 -50Q15 -68 29 -43Q14 -54 3 -50" fill="#175743" transform={'rotate('+a+' 3 -50)'}/>)}</>:
      ridge?<path d="M0 -65L-15 -14H-10L-19 0H18L10 -14H15" fill="#1b4641"/>:
      <><path d="M0 0V-43" stroke="#433f30" strokeWidth="6"/><circle cy="-44" r="24" fill={k%2?'#316443':'#204e3b'}/><circle cx="9" cy="-56" r="12" fill="#467847"/></>}
    </g>)}
  </svg>
}

type View=typeof mountView
export function CoursePicker({close,play}:{close:()=>void;play:(game:Game)=>void}){
  const [selected,select]=useState(0),[tee,box]=useState(0),[pin,cup]=useState(1),[start,hole]=useState(0)
  const [busy,setBusy]=useState(false)
  const route=routings[selected],course=generateCourse(route,tee,pin),current=course.holes[start]
  async function begin(){
    setBusy(true)
    const prefs=await loadPrefs().catch(()=>({left:false,wind:true}))
    const player={...golfer,clubs:advancedBag(),handedness:prefs.left?'left' as const:'right' as const}
    play(createGame(course,player,start,prefs.wind?course.weather:{...course.weather,wind:{x:0,z:0}}))
  }
  return <main className="course-book">
    <section>
      <header><div><small>ROAD TO D1 &nbsp; / &nbsp; 18 HOLES</small><h1>Choose your course</h1></div>
        <button onClick={close} disabled={busy}>Back to menu</button></header>
      <div className="course-showcase">
        <div className="venues">{routings.map((r,i)=>
          <button key={r.id} aria-pressed={i===selected} onClick={()=>select(i)}>
            <strong>{r.name}</strong><span>{r.setting}</span>
          </button>)}</div>
        <Landscape i={selected}/>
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
        <button onClick={begin} disabled={busy}>{busy?'Preparing tee…':'Tee off →'}</button></footer>
    </section>
  </main>
}

// Standalone world entry point. Reuse the match HUD's scorecard and next-hole
// controller without replacing career, practice, or tournament state.
function ClubhouseCourses({view}:{view:View}){
  const [picking,show]=useState(false),[game,play]=useState<Game>()
  if(game)return <Hud game={game} position="18 holes" mountView={view} exit={()=>{play(undefined);show(false)}}/>
  if(picking)return <CoursePicker close={()=>show(false)} play={play}/>
  return <button className="play-eighteen" onClick={()=>show(true)}>Play 18 holes <span>→</span></button>
}
export function installCourses(view:View){
  const host=document.createElement('div')
  host.className='world-round'
  document.body.append(host)
  const root=createRoot(host)
  root.render(<ClubhouseCourses view={view}/>)
  return ()=>{root.unmount();host.remove()}
}
