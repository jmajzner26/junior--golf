import { mountSound } from '../audio/sound.ts'
import '../audio/sound.css'
import { useEffect,useRef,useState } from 'react'
import { createGame,type Game } from '../engine/game.ts'
import { golfer } from '../engine/demo/fixture.ts'
import { course } from '../world/course.ts'
import { mountView } from '../graphics/view.ts'
import { scenicCourse } from '../data/scenery.ts'
import { drivingRange } from '../gameplay/courseTerrain.ts'
import { CoursePicker } from '../graphics/courses.tsx'
import { iconicCourse,type IconicVenue } from '../data/iconic.ts'
import { IconicCourses } from './IconicCourses.tsx'
import { CourseBook } from './CourseBook.tsx'
import { clubs, type Club } from '../gameplay/venues.ts'
import { advancedBag } from '../gameplay/bag.ts'
import { activeEvent, manual, nextIndex, pressure,step,relative,position } from '../career/circuit.ts'
import { venue,weather } from '../data/fields.ts'
import { date,practiceShot,rangeHit,start,toGolfer,type Season } from '../career/season.ts'
import { defaults,deleteSlot,loadPrefs,loadSlots,savePrefs,saveSlot,type Preferences,type Slot } from '../career/storage.ts'
import { LiveBoard } from './Tour.tsx'
import { DifficultyMenu } from './ShotOptions.tsx'
import { Hud } from './Hud.tsx'
import { Landscape, Avatar } from './ClubArt.tsx'
import { NewGolfer } from './NewGolfer.tsx'
import { Dashboard } from './Dashboard.tsx'
import './career.css'

type Screen='menu'|'quick'|'new'|'career'|'settings'|'slots'|'courses'|'featured'
type Mode='Quick play'|'Practice'|'Tournament'|'Training'|'Range'
const ids=[1,2,3,4]
const settings={
  motion:'Interface animations',confirmWeek:'Confirm before advancing a week',
  wind:'Wind in quick play',left:'Left-handed by default'
}

function SoundSettings(){
  const panel=useRef<HTMLDivElement>(null)
  useEffect(()=>mountSound(panel.current!),[])
  return <div ref={panel}/>
}

export function CareerApp(){
  const [screen,setScreen]=useState<Screen>('menu')
  const [prefs,setPrefs]=useState(defaults)
  const [slots,setSlots]=useState<Slot[]>([])
  const [reserved,setReserved]=useState<number[]>([])
  const [id,setId]=useState(0)
  const [status,setStatus]=useState('Loading…')
  const [ready,setReady]=useState(false)
  const [failure,setFailure]=useState(false)
  const [match,setMatch]=useState<{game:Game;mode:Mode}>()
  const saves=useRef(Promise.resolve())
  const revision=useRef(0)
  // One Vercel page-view tracker per hosted session, including during matches.
  useEffect(()=>{
    if(location.protocol!=='https:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname))return
    const src='/_vercel/insights/script.js'
    if(document.querySelector('script[src="'+src+'"]'))return
    const script=document.createElement('script')
    script.src=src
    script.defer=true
    document.head.append(script)
    return ()=>script.remove()
  },[])
  useEffect(()=>{
    let live=true
    Promise.all([loadSlots(),loadPrefs().catch(()=>defaults)]).then(([{saved,reserved},settings])=>{
      if(!live)return
      setSlots(saved)
      setReserved(reserved)
      setPrefs(settings)
      setStatus('Autosave on')
    }).catch(()=>{if(live)setFailure(true)}).finally(()=>{if(live)setReady(true)})
    return ()=>{live=false}
  },[])
  function queue(write:()=>Promise<unknown>){
    const ticket=++revision.current
    setStatus('Saving…')
    saves.current=saves.current.then(write).then(()=>{
      if(ticket===revision.current)setStatus('Saved')
    }).catch(()=>setFailure(true))
  }
  const latest=slots.slice().sort((a,b)=>b.updated-a.updated)[0]
  const active=slots.find(v=>v.id===id)??latest
  const free=ids.filter(n=>!reserved.includes(n)&&!slots.some(v=>v.id===n))
  function show(view:Screen){setScreen(view);window.scrollTo(0,0)}
  function open(n:number){setId(n);show('career')}
  function persist(n:number,season:Season){
    const expected=slots.find(v=>v.id===n)?.updated
    const slot:Slot={version:3,id:n,updated:Math.max(Date.now(),(expected??0)+1),season}
    setSlots(prev=>[...prev.filter(v=>v.id!==n),slot])
    if(!failure)queue(()=>saveSlot(slot,expected))
  }
  function edit(change:(draft:Season)=>void){
    if(!active)return
    const draft=structuredClone(active.season)
    change(draft)
    persist(active.id,draft)
  }
  function remove(slot:Slot){
    if(!window.confirm('Delete slot '+slot.id+' and all its progress?'))return
    if(!failure)queue(()=>deleteSlot(slot))
    setSlots(prev=>prev.filter(v=>v.id!==slot.id))
    if(slot.id===id)setId(0)
  }
  function play(mode:Mode,club?:Club|IconicVenue,startHole=0){
    const career=mode==='Tournament'||mode==='Training'||mode==='Range'
    const s=career?active?.season:undefined
    const player=s?toGolfer(s,golfer):{...golfer,clubs:advancedBag(),handedness:prefs.left?'left' as const:'right' as const}
    const live=s&&mode==='Tournament'?activeEvent(s):undefined
    const index=live?nextIndex(live):0
    const venueCourse=mode==='Range'?drivingRange():live?venue(course,live.spec,index):club?('holes' in club?iconicCourse(club):scenicCourse(club)):course
    const breeze=mode==='Quick play'&&prefs.wind
    const conditions=live?weather(live.spec,index):{wind:breeze?{x:2.3,z:-1.4}:{x:0,z:0},temperatureC:20}
    const game=createGame(venueCourse,player,startHole,conditions)
    if(s)game.setConditions({fatigue:s.fatigue/100,pressure:live&&!s.tour.practice?pressure(live):0})
    setMatch({game,mode})
  }
  const careerRound=match?.mode==='Range'||match?.mode==='Training'||match?.mode==='Tournament'
  useEffect(()=>{
    if(!match||!careerRound)return
    if(match.mode==='Range')return match.game.on('shotEnded',result=>{
      if(active&&rangeHit(active.season,result))edit(d=>practiceShot(d,result))
    })
    return match.game.on('holeCompleted',({strokes})=>{
      edit(d=>{
        if(match.mode==='Tournament')step(d,activeEvent(d)!,strokes)
        else d.practice=strokes
      })
    })
  },[match,careerRound,active])
  const current=match?.mode==='Tournament'&&active?activeEvent(active.season):undefined
  const card=current?.field.find(c=>c.id===0)
  function updatePrefs(patch:Partial<Preferences>){
    const next={...prefs,...patch}
    setPrefs(next)
    if(!failure)queue(()=>savePrefs(next))
  }
  if(match) return <Hud difficulty={prefs}
    leaderboard={current&&active&&!active.season.tour.practice?<LiveBoard s={active.season} l={current}/>:undefined} key={match.game.store.getState().hole.id}
    nextHole={current&&manual(current)&&match.game.store.getState().phase==='complete'?()=>play('Tournament'):undefined}
    round={current&&card?{spec:current.spec,scores:card.holes}:undefined}
    saveWarning={failure&&careerRound}
    rangeClubs={match.mode==='Range'?active?.season.rangeClubs??[]:undefined}
    game={match.game} mountView={mountView} careerRound={careerRound}
    eventScore={current&&card?relative(card,current.spec):undefined}
    position={current&&card?active?.season.tour.practice?'Practice':'#'+position(current,card):match.mode}
    exit={()=>{setMatch(undefined);window.scrollTo(0,0)}}/>
  const back=()=>show('menu')
  return <div className={'clubhouse'+(prefs.motion?'':' still')}>
    {reserved.length>0 && <div role="alert" className="banner">Unreadable or newer saves in slots {reserved.join(', ')}. Their data is protected.</div>}
    {failure && <div role="alert" className="banner">Storage unavailable or changed in another tab. New progress is in memory only. Keep this window open.</div>}
    {screen==='menu' && <main className="opening">
      <Landscape/>
      <div className="menu-panel">
        <small>Junior golf · Career simulator</small>
        <h1>ROAD TO <i>D1</i></h1>
        <p>From your first tee shot to signing day.</p>
        <nav>
          <button className={!active?'chosen':''} disabled={!ready} onClick={()=>show(free.length?'new':'slots')}>New Career <span>↗</span></button>
          <button className={active?'chosen':''} disabled={!active} onClick={()=>open(active.id)}>Continue Career
            {active && <small>{active.season.profile.first} · Slot {active.id}</small>}</button>
          <button onClick={()=>show('quick')}>Quick Play <small>Iconic Courses · World top 20</small></button>
          <button onClick={()=>show('featured')}>Play 18 holes <small>Choose tees and pins</small></button>
          <button onClick={()=>show('courses')}>Tour Courses <small>{clubs.length} courses · 18 holes each</small></button>
          <button onClick={()=>play('Practice')}>Practice <small>Calm conditions</small></button>
          <button disabled={!ready} onClick={()=>show('settings')}>Settings</button>
          <button disabled={!ready} onClick={()=>show('slots')}>Save Management <small>{slots.length} / 4</small></button>
        </nav>
        <small>{!ready?'Loading careers…':failure?'Session only':'Local saves · IndexedDB'}</small>
      </div>
    </main>}
    {screen==='featured' && <CoursePicker prefs={prefs} close={back} play={game=>{setScreen('menu');setMatch({game,mode:'Quick play'})}}/>}
    {screen==='quick' && <IconicCourses back={back} play={(v,i)=>play('Quick play',v,i)}
      originalName={course.name} original={()=>play('Quick play')} tour={()=>show('courses')}/>}
    {screen==='courses' && <CourseBook back={back} play={(club,index)=>play('Quick play',club,index)}/>}
    {screen==='new' && <NewGolfer left={prefs.left} available={free} back={back} create={(profile,n)=>{
      persist(n,start(profile,crypto.getRandomValues(new Uint32Array(1))[0]));open(n)
    }}/>}
    {screen==='career' && active && <Dashboard s={active.season} edit={edit} confirmWeek={prefs.confirmWeek}
      range={()=>play('Range')} status={failure?'Unsaved':status} menu={back} play={t=>play(t?'Tournament':'Training')}/>}
    {(screen==='settings'||screen==='slots') && <main className="utility"><section>
      <small>Road to D1</small><h1>{screen==='settings'?'Settings':'Save management'}</h1>
      {screen==='settings'?<>
        <SoundSettings/>
        <DifficultyMenu prefs={prefs} change={updatePrefs}/>
        <h3>General</h3>
        {(Object.keys(settings) as (keyof typeof settings)[]).map(k=>
          <label className="line" key={k}>{settings[k]}<input type="checkbox" checked={prefs[k]} onChange={e=>{
            updatePrefs({[k]:e.target.checked})
          }}/></label>)}
        <p>Handedness applies to new players and casual rounds. Career play uses your golfer’s profile.</p>
        <h3>On the course</h3><p>Press G for graphics and sound. Press Space or click three times to start, set power and strike. Aim with A / D, change clubs with Q / E, and set target distance with W / S. Use C for shot type, Z / X for shape and R to reset aim. Esc cancels a swing.</p>
      </>:<>
        <p>Careers autosave on this device after each change and completed hole, including tournament progress. Shots in progress are temporary.</p>
        {!free.length && <p>All slots are occupied. Free a slot to start another career.</p>}
        {ids.map(n=>{
          const slot=slots.find(v=>v.id===n),p=slot?.season.profile
          return <div className="line" key={n}><b>0{n}</b>
            {slot&&p?<><Avatar profile={p}/><div><b>{p.first} {p.last}</b>
              <small>{date(slot.season.week)} · {slot.season.results.length} events</small></div>
              <div className="actions"><button onClick={()=>open(n)}>Load</button>
                <button disabled={!free.length} onClick={()=>persist(free[0],structuredClone(slot.season))}>Copy</button>
                <button onClick={()=>remove(slot)}>Delete</button></div></>:<span>{reserved.includes(n)?'Protected save':'Empty slot'}</span>}
          </div>
        })}
      </>}
      <div className="actions"><button onClick={back}>← Main menu</button><small>{failure?'Session only':status}</small></div>
    </section></main>}
  </div>
}

