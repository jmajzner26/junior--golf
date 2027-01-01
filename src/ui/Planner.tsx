import {useState} from 'react'
import {activities,focus,limit,schedule,type Activity} from '../data/career.ts'
import {cost,date,ended,entryError,event,graduation,hours,money,preset,type Season} from '../career/season.ts'
import {changeDay,applyPlan,dayAt,shortDay,dayLabel,weekPlan,previewWeek,scheduleChange} from '../career/weekPlan.ts'
import {activeEvent} from '../career/circuit.ts'
import {Trophy} from './Trophy.tsx'

type Edit=(change:(draft:Season)=>void)=>void
const help:Partial<Record<Activity,string>>={
  'Private lessons':'Weakest skill · $65 per hour',Schoolwork:'4 hours a week maintains GPA',
  Rest:'Reduces fatigue','Tournament travel':'Reserved when an event starts'
}
const names:Partial<Record<Activity,string>>={'Driving practice':'Driving','Iron practice':'Irons','Wedge practice':'Wedges','Practice rounds':'Rounds','Private lessons':'Lesson','Tournament travel':'Travel'}
const label=(k:Activity)=>names[k]??k
const group=(k:Activity)=>k==='Schoolwork'||k==='Rest'?'personal':k==='Tournament travel'?'travel':'golf'
const presets=['Balanced','Intensive','Recovery','Clear'] as const

export function PracticeWeek({s:live,edit:save,initial=0,from=0,back}:{s:Season;edit:Edit;initial?:number;from?:number;back:()=>void}){
  const s=previewWeek(live,from)
  const future=s.week>live.week
  const edit:Edit=future?change=>save(d=>scheduleChange(d,from,change)):save
  const [day,pick]=useState(initial)
  const days=weekPlan(s),used=hours(s.plan)+s.recruiting.hours,travel=event(s)?.travel??0
  const locked=ended(s)||!!activeEvent(s)
  const selected=days[day]
  return <div className="week-editor">
    {future&&<div className="week-tools">
      <button onClick={back}>← This week</button>
      {live.practiceQueue?.[from]&&<button onClick={()=>save(d=>{if(d.practiceQueue)delete d.practiceQueue[from]})}>Remove scheduled change</button>}
      <b>Planning ahead · {date(from)}</b>
    </div>}
    <div className="week-intro"><div><h3>{future?'Starting '+date(from):'Practice schedule'}</h3>
      <p>Pick a day to adjust hours. {future?'Changes repeat from the date above until the next scheduled plan.':'This week repeats until you change it.'}</p></div>
      <div className="hours-left"><b>{limit-used} h left</b> of {limit} h<progress max={limit} value={used}/></div></div>
    <div className="week-tools"><span>Fill the week</span>
      {presets.map(k=><button key={k} disabled={locked||hours(preset(k,travel))+s.recruiting.hours>limit}
        onClick={()=>edit(d=>applyPlan(d,k))}>{k}</button>)}
      <b>{money(cost(s.plan))} planned</b>
    </div>
    {used>limit&&<p role="alert">Remove {used-limit} h to fit travel into your schedule.</p>}
    {!!s.recruiting.hours&&<p>{s.recruiting.hours} h reserved for recruiting, included in the weekly total.</p>}
    <div className="week-dates">{days.map((d,i)=>{
      const dt=dayAt(s.week,i)
      return <button key={i} aria-label={dayLabel(dt)+', '+hours(d)+' hours'} aria-pressed={i===day} onClick={()=>pick(i)}>
        <small>{shortDay(dt)}</small><strong>{dt.getUTCDate()}</strong><b>{hours(d)} h</b>
        <div>{activities.filter(k=>d[k]).map(k=><span key={k} data-type={group(k)}>{label(k)} · {d[k]}h</span>)}</div>
      </button>
    })}</div>
    <div className="day-title"><h3>{dayLabel(dayAt(s.week,day))}</h3><b>{hours(selected)} hours planned</b></div>
    {locked?<p>{ended(s)?'Season complete.':'Finish the active event to change this schedule.'}</p>:
    <div className="activity-list">{activities.map(k=><div key={k} className="activity-row" data-scheduled={!!selected[k]}>
      <div><b>{k}</b><small>{help[k]??focus[k].join(' · ')}{k==='Practice rounds'?' · $6/h':''}</small></div>
      <div className="step"><button aria-label={'Less '+k} disabled={!selected[k]||k==='Tournament travel'&&s.plan[k]<=travel}
        onClick={()=>edit(d=>changeDay(d,day,k,-1))}>−</button>
        <b>{selected[k]} h</b><button aria-label={'More '+k} disabled={used>=limit||future&&k==='Tournament travel'}
          onClick={()=>edit(d=>changeDay(d,day,k,1))}>+</button></div></div>)}</div>}
  </div>
}

const monthId=(d:Date)=>d.getUTCFullYear()*12+d.getUTCMonth()
const key=(d:Date)=>d.getTime()
const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
type Slot={week:number;day:number}
export function Calendar({s,practice,events,cabinet}:{s:Season;practice:(day:number,week:number)=>void;events:(week:number)=>void;cabinet:()=>void}){
  const today=dayAt(s.week)
  const [month,change]=useState(monthId(today))
  const [selected,choose]=useState<Slot>({week:s.week,day:0})
  const first=new Date(Date.UTC(Math.floor(month/12),month%12,1))
  const offset=(first.getUTCDay()+6)%7
  const cells=Math.ceil((new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()+offset)/7)*7
  const last=ended(s)?s.week:s.stage?s.week+51:Math.min(graduation(s)-1,s.week+51)
  const slots=new Map<number,Slot>()
  for(let w=0;w<=last;w++)for(let d=0;d<7;d++)slots.set(key(dayAt(w,d)),{week:w,day:d})
  const grid=Array.from({length:cells},(_,i)=>new Date(key(first)+(i-offset)*86400000))
  const plans=new Map<number,ReturnType<typeof weekPlan>>()
  function planned(w:number){
    if(!plans.has(w))plans.set(w,weekPlan(previewWeek(s,w)))
    return plans.get(w)!
  }
  const week=selected.week,day=selected.day
  const historical=week<s.week
  const result=s.results.find(r=>r.week===week)
  const old=s.history.find(h=>h.week===week)
  const current=week===s.week&&!ended(s)
  const booking=(w:number)=>w===s.week&&s.entered!==null?s.entered:s.tour.pending.find(p=>p.week===w)?.tier
  const matches=historical||ended(s)?[]:schedule(week,s.stage)
  const range=dayAt(week,day)
  const details=planned(week)[day]
  function browse(id:number){
    const start=Date.UTC(Math.floor(id/12),id%12,1)
    const slot=[...slots].find(([stamp])=>stamp>=start)?.[1]
    if(!slot)return
    change(id);choose(slot)
  }
  return <div className="date-layout">
    <div className="month-view">
      <div className="month-head"><h2>{first.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</h2>
        <div className="actions">
          <button aria-label="Previous month" disabled={month<=monthId(dayAt(0))} onClick={()=>browse(month-1)}>‹</button>
          <button onClick={()=>{change(monthId(today));choose({week:s.week,day:0})}}>This week</button>
          <button aria-label="Next month" disabled={month>=monthId(dayAt(last,6))} onClick={()=>browse(month+1)}>›</button>
        </div>
      </div>
      <div className="month-grid">
        {weekdays.map(d=><small key={d}>{d}</small>)}
        {grid.map(dt=>{
          const slot=slots.get(key(dt))
          if(!slot||monthId(dt)!==month)return <span className="empty-date" key={key(dt)}>{monthId(dt)===month?dt.getUTCDate():''}</span>
          const {week:w,day:d}=slot
          const live=w===s.week&&!ended(s)
          const entries=w>=s.week&&!ended(s)&&d===0?schedule(w,s.stage):[]
          const won=d===0&&s.results.find(r=>r.week===w)
          const entry=entries.find(t=>booking(w)===t.id)??entries[0]
          const plan=w>=s.week&&!ended(s)?planned(w)[d]:undefined
          const sessions=plan?activities.filter(k=>plan[k]):[]
          const description=[dayLabel(dt),entry?.title,won&&won.title,...sessions.map(k=>k+' '+plan![k]+' h')].filter(Boolean).join(', ')
          return <button key={key(dt)} title={description} aria-label={description} aria-pressed={w===week&&d===day}
            data-current={live} data-change={d===0&&!!s.practiceQueue?.[w]} data-booked={booking(w)!=null} onClick={()=>{
              choose(slot)
              if(window.innerWidth<=1120)document.querySelector('.season-desk .agenda')?.scrollIntoView({block:'start'})
            }}>
            <b>{dt.getUTCDate()}</b>
            {entry?<><Trophy tier={entry.id} {...entry}/><span>{booking(w)!=null?s.tour.pending.find(b=>b.week===w)?.wait?'Waitlist':'Booked':entries.length===1?entry.name:entries.length+' events'}</span></>:
              won?<>{won.place<=3&&<Trophy {...won}/>}<span>#{won.place}</span></>:null}
            {!!sessions.length&&<em>{hours(plan!)}h <i>{label(sessions[0])+(sessions.length>1?' +'+(sessions.length-1):'')}</i></em>}
          </button>
        })}
      </div>
      <div className="month-key"><span>Practice hours</span><span>Current week</span><span>Event week</span></div>
      <p>Pick any date to plan practice or explore that week’s events. Trophies mark the start of tournament weeks.</p>
    </div>
    <div className="agenda">
      <small>{historical?'Completed':current?'This week':'Week of '+date(week)}</small>
      <h3>{dayLabel(range)}</h3>
      {!historical&&!ended(s)&&<>
        {!current&&<p>{s.practiceQueue?.[week]?"New plan starts this week.":"Repeating weekly plan"}</p>}
        {hours(details)?activities.filter(k=>details[k]).map(k=><div className="line" key={k}><span>{k}</span><b>{details[k]} h</b></div>):<p>No practice planned for this day.</p>}
        <button className="cta" onClick={()=>practice(day,week)}>{current?"Edit this day":"Plan from this week"} →</button>
      </>}
      {historical&&<>{old&&<p>{hours(old.plan)} h trained that week · {old.rating} overall</p>}
        {result?<div className="agenda-entry">{result.place<=3&&<Trophy {...result}/>}<h3>{result.title}</h3>
          <p>Finished #{result.place} · {result.strokes} strokes</p>
          {result.place<=3&&<button onClick={cabinet}>View trophy →</button>}</div>:<p>No tournament result for this week.</p>}</>}
      {matches.length>0?<><h4>Events this week</h4>{matches.map(t=>{
        const booked=booking(week)===t.id,reason=entryError(s,t.id,week)
        return <div className="agenda-entry" key={t.id}>
          <Trophy {...t} tier={t.id}/><b>{t.title}</b>
          <small>{t.holes} holes · {money(t.fee)}</small>
          <small>{booked?s.tour.pending.find(b=>b.week===week)?.wait?'Waitlisted':'Registered':(/^\d+ stars$/.test(reason)?'Requires '+reason:reason)||'Enter by '+date(t.deadline)}</small>
        </div>
      })}<button onClick={()=>events(week)}>View events →</button></>:
        !historical&&<p>{ended(s)?'Season complete.':'Training week · No tournaments'}</p>}
    </div>
  </div>
}
