import {PracticeWeek, Calendar} from './Planner.tsx'
import {Finances, Statistics, Pages} from './CareerPanels.tsx'
import {Collection, Trophy} from './Trophy.tsx'
import './seasonDesk.css'
import { styleOf } from '../data/playStyles.ts'
import { formatHandicap as handicap } from '../shared/handicap.ts'
import { Equipment,ResultDialog } from './Equipment.tsx'
import { wallet } from '../career/equipment.ts'
import { progress,target,upgradeSkill,qualification } from '../career/progression.ts'
import { nextStage } from '../career/season.ts'
import { schools } from '../data/colleges.ts'
import { Recruiting } from './Recruiting.tsx'
import { Tour,Rankings } from './Tour.tsx'
import { activeEvent } from '../career/circuit.ts'
import { useState } from 'react'
import { activities,limit,schedule,skills } from '../data/career.ts'
import { advance,age,average,date,ended,event,
  graduation,hours,money,overall,points,rankTable,round,skill,speed,trainToEvent,weekError,year,
  type Season } from '../career/season.ts'
import { Avatar, Landscape } from './ClubArt.tsx'

const tabs=['Home','Calendar','Practice','Tournaments','Rankings','Recruiting','Equipment','Statistics','Finances','Inbox','Trophy cabinet'] as const
type Tab=typeof tabs[number]
type Edit=(change:(draft:Season)=>void)=>void
type Props={s:Season;edit:Edit;play:(tournament:boolean)=>void;range:()=>void;menu:()=>void;confirmWeek:boolean;status:string}

function Bar({label,value}:{label:string;value:number}){
  return <div className="bar"><div>{label}<b>{Math.round(value)}</b></div><meter min="0" max="100" value={value}/></div>
}
function Skills({s,edit}:{s:Season;edit:Edit}){
  const p=progress(s),style=styleOf(s.profile.archetype)
  return <section>
    <div className="line"><h3>Level {p.level}</h3><b>{p.available} upgrade points</b></div>
    <progress value={p.xp} max={target(p.level)}/>
    <p>{p.xp} / {target(p.level)} XP · Each level gives 3 points. Spend one to add 1 to any attribute.</p>
    <small>Training earns up to 15 XP per week. Practice hole +15 XP. Range challenge +25 XP. Play tournament holes for more XP than simulation.</small>
    {skills.map(k=><div className="line" key={k}>
      <div style={{flex:1}}><Bar label={k} value={skill(s,k)}/>{(k===style.primary||k===style.secondary)&&<small>{style.name} · 15% faster training</small>}</div>
      <button aria-label={'Upgrade '+k} disabled={!p.available||!!activeEvent(s)||s.ratings[k]>=100}
        onClick={()=>edit(d=>upgradeSkill(d,k))}>{s.ratings[k]>=100?'Max':'+1'}</button>
    </div>)}
  </section>
}
function Log({s}:{s:Season}){
  const [all,setAll]=useState(false)
  return <section><h3>Practice history</h3>
    {!s.history.length && <p>Complete a week to track your development.</p>}
    {[...s.history].reverse().slice(0,all?undefined:5).map(row=>
      <details key={row.week}><summary>{date(row.week)} · {hours(row.plan)} h · OVR {row.rating}</summary>
        <p>{activities.filter(k=>row.plan[k]).map(k=>k+' '+row.plan[k]+' h').join(' / ') || 'Off week'}</p>
        <p>Handicap {handicap(row.handicap)} · Swing speed {row.speed} mph</p>
      </details>)}
    {s.history.length>5 && <button onClick={()=>setAll(!all)}>{all?'Recent weeks':'All weeks'}</button>}
  </section>
}

export function Dashboard({s,edit,play,range,menu,confirmWeek,status}:Props) {
  const [tab,setTab]=useState<Tab>(activeEvent(s)?'Tournaments':ended(s)&&s.signed!==undefined?'Recruiting':'Home')
  const [focused,setFocused]=useState<number>()
  const [day,setDay]=useState(0)
  const [selectedWeek,setSelectedWeek]=useState<number>()
  const [practiceTab,setPracticeTab]=useState(0)
  const [seen,setSeen]=useState(s.results.length)
  const balance=wallet(s).balance
  const p=s.profile, t=event(s), done=ended(s), latest=s.results.at(-1)
  const rankings=rankTable(s), wins=s.results.filter(r=>r.place===1)
  const weeks=s.stage?52:graduation(s)-s.week
  const xp=progress(s), q=qualification(s)
  const style=styleOf(p.archetype),news=s.life.last
  const stageLabel=s.stage==='College'?(s.signed===undefined?'College · Walk-on':schools[s.signed].name):s.stage??'Junior'
  function moveUp(){edit(nextStage);switchTab('Home')}
  const switchTab=(key:Tab)=>{setFocused(undefined);setTab(key);setDay(0);setSelectedWeek(undefined);setPracticeTab(0);window.scrollTo(0,0)}
  const scouts=activeEvent(s)?.observers??[]
  const field=<>{scouts.length>0&&<div className="banner">Scouting today · {scouts.map(i=>schools[i].coach+' ('+schools[i].name+')').join(', ')} · Extra pressure</div>}<Tour initialWeek={selectedWeek} s={s} edit={edit} play={play}/></>
  const summary=<section><h3>Player condition</h3>
    <Bar label="Confidence" value={s.confidence}/><Bar label="Motivation" value={s.motivation}/>
    <Bar label="Fatigue" value={s.fatigue}/>
    <div className="line"><span>Form</span><b>{s.form>0?'+':''}{round(s.form)}</b></div>
    <div className="line"><span>Health</span><b>{s.injury?'Injured · '+s.injury+' weeks':'Healthy'}</b></div>
    <div className="line"><span>Swing speed</span><b>{speed(s)} mph</b></div>
    <div className="line"><span>Academic GPA</span><b>{s.gpa.toFixed(2)}</b></div>
    <div className="line"><span>Tournament coins</span><b>{balance}</b></div>
    <div className="line"><span>Budget left</span><b>{money(s.cash)}</b></div>
  </section>
  const history=<section><h3>Tour results</h3>
    {!latest && <p>Enter a junior event to post your first score.</p>}
    {[...s.results].reverse().map(r=><div className="line" key={r.week}>
      <div>{r.place<=3&&!r.cut&&<Trophy {...r}/>}<b>{r.title}</b><small>{date(r.week)} · {r.holes}H · {r.cut?'MC':r.played?'Played finish':'Simulated'}</small></div>
      <div>{r.strokes} strokes<small>#{r.place} of {r.field} · +{r.points} pts{r.reward?' · +'+r.reward.total+' coins':''}</small></div></div>)}</section>
  const advanceWeek=()=>{
    if(confirmWeek && !window.confirm(t?'Simulate the tournament and finish the week?':'Finish this week?')) return
    edit(d=>advance(d))
    if(t) switchTab('Home')
  }
  const offers=s.schools.filter(c=>c.award).length
  return <div className="career season-desk">
    {s.results.length>seen && latest?.reward && <ResultDialog s={s} result={latest} close={()=>setSeen(s.results.length)}
      shop={()=>{setSeen(s.results.length);switchTab('Equipment')}}/>}
    <aside className="sidebar">
      <button className="brand" onClick={menu}>ROAD TO <i>D1</i></button>
      <div className="identity"><Avatar profile={p}/><div><b>{p.first} {p.last}</b>
        <small>Age {age(s)} · {style.name}</small></div></div>
      <select className="jump-page" aria-label="Career pages" value={tab} onChange={e=>switchTab(e.target.value as Tab)}>
        {tabs.filter(k=>!s.stage||k!=='Recruiting').map(k=><option key={k}>{k}</option>)}
      </select>
      <nav>{tabs.filter(k=>!s.stage||k!=='Recruiting').map((k,i)=><button key={k} aria-current={tab===k?'page':undefined} onClick={()=>switchTab(k)}>
        <span>{String(i+1).padStart(2,'0')}</span>{k}
        {k==='Inbox' && s.inbox.some(m=>!m.read) && <i aria-label="Unread messages"/>}
      </button>)}</nav>
      <button className="menu-back" onClick={menu}>← Main menu</button>
    </aside>
    <main className="desk">
      <header><div><small>{date(s.week)} · Week {s.week%52+1}</small><h1>{tab}</h1></div>
        <div className="actions"><small role="status">{status}</small>
          {!done && weeks>1 && !schedule(s.week,s.stage).length && <button disabled={!!weekError(s)} onClick={()=>{
            if(!confirmWeek||window.confirm('Train until your next event, scheduled plan or season update?')) {
              edit(trainToEvent)
            }
          }}>Train to next event</button>}
          {!done && !activeEvent(s) && <button className="cta" onClick={advanceWeek} disabled={!!weekError(s)}>{t?'Simulate event & advance':'Advance week'} →</button>}</div>
      </header>
      {tab==='Home'&&news?.week===s.week&&<div role="status" className="life-news">
        <div><small>Life off the course · {date(news.week)}</small>
          <h3>{news.title}</h3><p>{news.story}</p><strong>{news.impact}</strong>
        </div>
        <button onClick={()=>switchTab('Inbox')}>Inbox →</button>
      </div>}
      {activeEvent(s) && tab!=='Tournaments' && <button className="banner" onClick={()=>switchTab('Tournaments')}>Return to tournament →</button>}
      {done && <button className="cta" onClick={moveUp}>Start college · {s.signed===undefined?'Walk on':schools[s.signed].name}</button>}
      {s.stage==='College' && <section className="line"><div><b>{stageLabel} · Earn your PGA Tour card</b>
        <p>{q.starts} / 8 starts · {q.cuts} / 3 cuts made</p></div>
        {q.ready && <button disabled={!!activeEvent(s)||s.entered!==null} className="cta" onClick={moveUp}>Join PGA Tour</button>}</section>}
      {tab==='Home' && <section className="line"><div style={{flex:1}}><b>Level {xp.level} · {xp.xp} / {target(xp.level)} XP</b>
        <progress max={target(xp.level)} value={xp.xp}/></div><button onClick={()=>{switchTab('Practice');setPracticeTab(2)}}>Upgrade attributes · {xp.available} points</button></section>}
      {done && <div className="banner">{s.signed!==undefined?'Signed with '+schools[s.signed].name+' · '+schools[s.signed].division:'Graduated · Junior career complete'} · {s.results.length} events · {wins.length} wins</div>}
      {!done && !activeEvent(s) && weekError(s) && <button className="banner" onClick={()=>switchTab('Practice')}>{weekError(s)} · Edit practice plan →</button>}
      {!s.stage && !done && weeks<=5 && <div className="banner">{weeks} weeks until graduation. Accept an offer before the season ends.</div>}
      {tab==='Home' && <>
        <div className="feature"><Landscape/><div>
          <small>{done?'Career record':t?t.name+' tour · Entered':stageLabel+' season · '+year(s.week)}</small>
          <h2>{done?p.first+' '+p.last:t?.title??(schedule(s.week,s.stage).length?'Tournament week':'Training week')}</h2>
          <p>{done?'Review your time on tour.':t?'Play or simulate your '+t.holes+'-hole event.':(hours(s.plan)+s.recruiting.hours)+' of '+limit+' hours planned · '+(s.stage??weeks+' weeks to graduation')}</p>
          <button onClick={()=>switchTab(done?'Statistics':schedule(s.week,s.stage).length?'Tournaments':'Practice')}>
            {done?'View statistics':t?'Go to event':schedule(s.week,s.stage).length?'Choose a tournament':'Plan practice'} →</button>
        </div></div>
        <div className="home-links">
          <button onClick={()=>switchTab('Calendar')}>Open calendar →</button>
          <button onClick={()=>switchTab('Practice')}>{hours(s.plan)} h planned · Edit week →</button>
          <button onClick={()=>switchTab('Trophy cabinet')}>{wins.length} wins · Trophy cabinet →</button>
        </div>
        <div className="strip">{[['Overall',Math.round(overall(s))],['Handicap',handicap(s.handicap)],['Tour rank','#'+(rankings.findIndex(x=>x.me)+1)],['Points',points(s)],['Level',xp.level]].map(([label,value])=>
          <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
        {latest && latest.week===s.week-1 && <section className="recap">
          <div><small>Final result · {latest.title}</small><h3>#{latest.place} of {latest.field} · {latest.strokes} strokes</h3></div>
          <b>+{latest.points} points{latest.reward?' · +'+latest.reward.total+' coins':''}</b><button onClick={()=>switchTab('Rankings')}>Standings →</button>
        </section>}
        <div className="columns"><div>
          {s.stage?<section><h3>{stageLabel}</h3><p>{s.stage==='College'?'Play 54-hole college events. Finish in the top half or tied after 36 holes to make the cut.':'Play four rounds against PGA Tour golfers. Event fields and course layouts are simulated.'}</p>
            <button onClick={()=>switchTab('Tournaments')}>Tour schedule</button></section>:<section><h3>Road to a scholarship</h3>
            <div className="line"><span>Events played</span><b>{s.results.length}</b></div>
            <div className="line"><span>Recent scoring average</span><b>{average(s)??'No scores'}</b></div>
            <div className="line"><span>Offers open</span><b>{offers}</b></div>
            <div className="line"><span>Target schools</span><b>{s.schools.filter(c=>c.target).length} / {schools.length}</b></div>
            <p>{s.recruiting.verbal!=null?'Committed to '+schools[s.recruiting.verbal].name:offers?'Compare tuition, aid and your projected role before committing.':s.recruiting.resume?'Introduce yourself to coaches and send your latest results.':'Create your recruiting résumé and find a college team.'}</p>
            <button onClick={()=>switchTab('Recruiting')}>View college targets →</button></section>}
          <section><h3>Tour news</h3>{s.inbox.slice(0,3).map((m,i)=><button className="news" key={i} onClick={()=>switchTab('Inbox')}>{m.subject} →</button>)}</section>
        </div>{summary}</div>
      </>}
      {tab==='Calendar' && <Calendar key={s.week} s={s} practice={(i,w)=>{switchTab('Practice');setDay(i);setSelectedWeek(w)}}
        events={w=>{switchTab('Tournaments');setSelectedWeek(w)}} cabinet={()=>switchTab('Trophy cabinet')}/>}
      {tab==='Practice' && <Pages label="Practice" initial={practiceTab} pages={[
        ['Weekly plan',<PracticeWeek s={s} edit={edit} initial={day} from={selectedWeek} back={()=>switchTab('Practice')}/>],
        ['Range & course',<div className="panel-pair"><section>
        <h3>Driving range</h3>
        <p>Land three different clubs between the white lines, at least 50 yards out. Earn 25 XP and +2 confidence once a week.</p>
        <button onClick={range} disabled={done || !!activeEvent(s) || !!s.injury}>Enter driving range</button>
        <p>{s.rangeClubs?.length===3?'Challenge complete · +2 confidence':(s.rangeClubs?.length??0)+' / 3 clubs'}</p>
        </section><section><h3>On-course session</h3><p>Complete a practice hole for a weekly course management and confidence bonus. Uses your current bag and fatigue.</p>
        <button onClick={()=>play(false)} disabled={done || !!activeEvent(s) || !!s.injury || s.practice!==undefined}>
          {s.practice!==undefined?'Completed in '+s.practice+' strokes':s.injury?'Recover first':'Play practice hole'}</button>
        </section></div>],
        ['Upgrade skills · '+xp.available,<Skills s={s} edit={edit}/>],
        ['History',<Log s={s}/>]
      ]}/>}
      {tab==='Tournaments' && field}
      {tab==='Rankings' && <Rankings s={s}/>}
      {tab==='Recruiting' && <Recruiting s={s} edit={edit} rank={rankings.findIndex(x=>x.me)+1} initial={focused}/>}
      {tab==='Equipment' && <Equipment s={s} edit={edit}/>}
      {tab==='Statistics' && <Statistics s={s} skills={<Skills s={s} edit={edit}/>} history={history} log={<Log s={s}/>} condition={summary}/>}
      {tab==='Finances' && <Finances s={s} practice={()=>switchTab('Practice')} shop={()=>switchTab('Equipment')}/>}
      {tab==='Inbox' && <section><div className="line"><h3>Messages</h3><button disabled={!s.inbox.some(m=>!m.read)} onClick={()=>edit(d=>d.inbox.forEach(m=>m.read=true))}>Mark all read</button></div>
        {s.inbox.map((m,i)=><details key={s.inbox.length-i} onToggle={e=>{if(e.currentTarget.open&&!m.read)edit(d=>{d.inbox[i].read=true})}}>
          <summary>{!m.read?'● ':''}{m.subject} · {date(m.week)}</summary><p>{m.body}</p>{m.program!=null && <button onClick={()=>{switchTab('Recruiting');setFocused(m.program)}}>View program →</button>}</details>)}</section>}
      {tab==='Trophy cabinet' && <>
        {s.signed!==undefined && <h2>{schools[s.signed].name} · {schools[s.signed].division} commitment</h2>}
        <Collection results={s.results} go={()=>switchTab('Tournaments')}/>
      </>}
    </main>
  </div>
}

