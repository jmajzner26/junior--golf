import { Trophy } from './Trophy.tsx'
import { formatHandicap } from '../shared/handicap.ts'
import { PrizeTable,Receipt } from './Equipment.tsx'
import { purse } from '../career/equipment.ts'
import { useState } from 'react'
import { schedule, skills, tours, type EventSpec } from '../data/career.ts'
import { courseHost as host, courseTotals, layout, tournamentTees, weather, type Junior } from '../data/fields.ts'
import { activeEvent,board,entryRoute,historyLabel,isOver,manual,modes,nameOf,nextIndex,personal,position,
  rankings,relative,scopes,skip,startEvent,step,teeTime,waitPosition,type Live,type Mode,type Scope } from '../career/circuit.ts'
import { advance,cancelBooking,date,enter,entryError,event,graduation,money,round,weekError,withdraw,type Season } from '../career/season.ts'
import { signed } from '../career/round.ts'
import './tour.css'

type Props={s:Season;edit:(fn:(d:Season)=>void)=>void;play:(competition:boolean)=>void}
const tabs=['Leaderboard','Tee times','Scorecards'] as const
const pct=(n:number)=>Math.round(n*100)+'%'

function CourseLine({t,round=0}:{t:EventSpec;round?:number}){
  const {par,yards}=courseTotals(t,round)
  return <>{host(t).name} · Par {par} · {yards.toLocaleString('en-US')} yd</>
}

export function LiveBoard({s,l}:{s:Season;l:Live}){
  const [tab,setTab]=useState<typeof tabs[number]>('Leaderboard')
  const [id,setId]=useState(0)
  const ordered=board(l), card=l.field.find(c=>c.id===id)??ordered[0]
  const rounds=Math.ceil(l.spec.holes/18)
  return <section className="live-board">
    <div className="actions">{tabs.map(k=><button className={tab===k?'cta':''} key={k} onClick={()=>setTab(k)}>{k}</button>)}</div>
    {tab==='Leaderboard' && <div className="table-scroll"><table><thead><tr>
      <th>Pos</th><th>Player</th><th>Par</th><th>Thru</th>
      {Array.from({length:rounds},(_,i)=><th key={i}>R{i+1}</th>)}<th>Total</th></tr></thead>
      <tbody>{ordered.map(c=><tr className={c.id?'':'mine'} key={c.id}>
        <td>{c.cut?'MC':position(l,c)}</td><td><button onClick={()=>{setId(c.id);setTab('Scorecards')}}>{nameOf(s,c.id)}</button></td>
        <td>{signed(relative(c,l.spec))}</td><td>{c.holes.length===l.spec.holes?'F':c.holes.length}</td>
        {Array.from({length:rounds},(_,i)=><td key={i}>{c.holes.slice(18*i,18*(i+1)).reduce((n,h)=>n+h,0)||'–'}</td>)}
        <td>{c.total||'–'}{c.extra.length>0?' *':''}</td></tr>)}</tbody></table></div>}
    {tab==='Tee times' && l.groups.map((g,i)=><div className={'line '+(g.includes(0)?'mine':'')} key={i}>
      <b>{teeTime(i)}</b><span>{g.map(x=>nameOf(s,x)).join(' / ')}</span></div>)}
    {tab==='Scorecards' && <>
      <select aria-label="Player scorecard" value={card.id} onChange={e=>setId(+e.target.value)}>{ordered.map(c=>
        <option value={c.id} key={c.id}>{nameOf(s,c.id)}</option>)}</select>
      <div className="table-scroll">
        {Array.from({length:l.spec.holes/9},(_,i)=><table key={i}>
          <thead><tr><th>R{Math.floor(i/2)+1}</th>{Array.from({length:9},(_,j)=><th key={j}>{i%2*9+j+1}</th>)}<th>Σ</th></tr></thead>
          <tbody>{['Yards','Par','Shots'].map(k=>{
            const cells=Array.from({length:9},(_,j)=>k==='Shots'?card.holes[9*i+j]:layout(l.spec,9*i+j)[k==='Par'?'par':'yards'])
            return <tr key={k}><th>{k}</th>{cells.map((v,j)=><td key={j}>{v??'–'}</td>)}
              <td>{cells.reduce((a,b)=>a+(b??0),0)||'–'}</td></tr>
          })}</tbody>
        </table>)}
      </div>
      {!!card.extra.length && <p>Playoff strokes · {card.extra.join(' / ')}</p>}
    </>}
    {!!l.playoffHole && <p>* Playoff · {l.playoffHole} extra holes. Regulation scores exclude playoff strokes.</p>}
  </section>
}
function Competition({s,edit,play,l}:{l:Live}&Props){
  const t=l.spec, i=nextIndex(l), me=l.field.find(c=>!c.id)!
  const w=weather(t,i),h=layout(t,i), done=isOver(l), rehearsal=!!s.tour.practice
  const group=l.groups.findIndex(g=>g.includes(0))
  const act=(fn:(d:Season,l:Live)=>void)=>edit(d=>fn(d,activeEvent(d)!))
  return <>
    <section className="event-strip"><Trophy {...t} tier={t.id}/>
      <small>{rehearsal?'Practice round':t.org} · {t.holes} holes · {l.mode}</small>
      <h2>{t.title}</h2>
      <p><CourseLine t={t} round={Math.floor(Math.min(i,t.holes-1)/18)}/></p>
      <div className="actions">
        <b>{me.cut?'Missed cut':'#'+position(l,me)+' · '+signed(relative(me,t))}</b>
        <span>Through {l.through}</span>
        {l.cutAt!=null && <span>Cut at {l.cutAt}</span>}
        {l.playoff.length>0 && <span>Playoff · {l.playoff.map(id=>nameOf(s,id)).join(', ')}</span>}
      </div>
      {done?<><p>{rehearsal?'Course preparation complete. A familiarity bonus applies to this event.':'Winner · '+nameOf(s,l.winner!)}</p>
        {!rehearsal&&<Receipt r={purse(t.id,t.holes,position(l,me),l.played.filter(n=>n<t.holes).length,me.cut)}/>}
        <button className="cta" onClick={()=>edit(d=>{
          if(d.tour.practice){d.tour.rehearsed=d.week;delete d.tour.practice}
          else advance(d)
        })}>{rehearsal?'Back to registration':'Post results & advance'}</button></>:<>
        <p>{l.playoff.length?'Sudden death':'Round '+(1+Math.floor(i/18))} · Hole {h.number} · Par {h.par} · {h.yards} yd
          &nbsp; / &nbsp; {Math.round(Math.hypot(w.wind.x,w.wind.z)/.44704)} mph · {w.rain?'Rain':'Clear'} · {w.temperatureC}°C</p>
        {group>=0 && <p>{teeTime(group)} · {l.groups[group].map(x=>nameOf(s,x)).join(' / ')}</p>}
        <div className="actions">
          {manual(l)?<button className="cta" onClick={()=>play(true)}>Play hole {h.number} →</button>:
            <button className="cta" onClick={()=>act((d,v)=>skip(d,v))}>{me.cut?'Finish field':l.mode==='Simulate event'?'Simulate event':'Advance to next playable hole'}</button>}
          <button onClick={()=>act((d,v)=>step(d,v))}>Simulate one hole</button>
          {l.mode!=='Simulate event' && <button onClick={()=>act((d,v)=>skip(d,v,true))}>Simulate remaining</button>}
        </div>
      </>}
    </section>
    <LiveBoard s={s} l={l}/>
  </>
}

function Options({s,edit,t}:Pick<Props,'s'|'edit'>&{t:EventSpec}){
  const [mode,setMode]=useState<Mode>('Every shot')
  const [selected,setSelected]=useState([t.holes])
  const ready=!weekError(s)
  return <section className="event-strip"><Trophy {...t} tier={t.id}/>
    <small>Confirmed · {t.org} · {t.holes} holes</small><h2>{t.title}</h2>
    <p><CourseLine t={tournamentTees(t,s.profile.age)}/></p>
    <p>{t.holes>=36?'Top half and ties after '+(t.holes>=54?36:18)+' holes. ':''}Sudden death for first place.</p>
    <PrizeTable tier={t.id} holes={t.holes}/>
    <label>Play format <select aria-label="Play format" value={mode} onChange={e=>setMode(e.target.value as Mode)}>
      {modes.map(m=><option key={m}>{m}</option>)}</select></label>
    {mode==='Selected holes' && Array.from({length:Math.ceil(t.holes/18)},(_,r)=>
      <div key={r} className="picks"><b>R{r+1}</b>
        {Array.from({length:Math.min(18,t.holes)},(_,j)=>{
          const n=r*18+j+1
          return <button key={n} aria-pressed={selected.includes(n)} onClick={()=>
            setSelected(selected.includes(n)?selected.filter(x=>x!==n):[...selected,n])}>{j+1}</button>
        })}</div>)}
    {mode==='Important moments' && <p>Play the turn, the cut hole, the finish and late holes when you’re in contention.</p>}
    <div className="actions">
      <button className="cta" disabled={!ready||mode==='Selected holes'&&!selected.length} onClick={()=>edit(d=>startEvent(d,mode,selected))}>Start event →</button>
      <button disabled={!ready||s.tour.rehearsed===s.week} onClick={()=>edit(d=>startEvent(d,'Every shot',[],true))}>
        {s.tour.rehearsed===s.week?'Practice complete':'Practice round'}</button>
      <button onClick={()=>edit(withdraw)}>Withdraw &amp; refund</button>
    </div>
  </section>
}

export function Tour(props:Props & {initialWeek?:number}){
  const {s,edit,initialWeek}=props
  const [offset,setOffset]=useState(0)
  const [level,setLevel]=useState(-1)
  const [filter,show]=useState(initialWeek==null?'Open to me':'Selected week')
  const l=activeEvent(s),t=event(s),c=personal(s)
  if(l)return <Competition {...props} l={l}/>
  const last=s.stage?s.week+52:Math.min(graduation(s),s.week+52)
  const dates=Array.from({length:Math.max(0,last-s.week)},(_,i)=>s.week+i)
    .flatMap<EventSpec>(w=>schedule(w,s.stage)).filter(e=>level===-1||level===e.id)
    .map(e=>{
      const pending=s.tour.pending.find(v=>v.week===e.week&&v.tier===e.id)
      const entered=e.week===s.week&&e.id===s.entered
      return {e,pending,entered,reason:entryError(s,e.id,e.week)}
    })
  const visible=dates.filter(({e,pending,entered,reason})=>filter==='All events'||
    (filter==='Selected week'?e.week===initialWeek:filter==='My entries'?pending||entered:!reason))
  const page=Math.min(offset,Math.max(0,Math.floor((visible.length-1)/6)*6))
  const choose=(name:string)=>{show(name);setOffset(0)}
  return <>
    {t&&<Options s={s} edit={edit} t={t} key={t.week}/>}
    <div className="entry-guide">
      <div><h3>{s.stage??'Junior tour'} · Registration</h3>
        <p>{s.stage?'Entry fees are covered for members.':'One event per week. Register now, then return here in the event week to play.'}</p></div>
      {!s.stage&&<div><b>{c.stars} entry stars · {money(s.cash)} available</b>
        <details><summary>How to qualify</summary>
          <p>Stars last 52 weeks. Earn one for a top-half finish, two for a top quarter, three for a podium or four plus a tier bonus for winning. Wins unlock the next level. A top-five qualifier finish opens the National Open and Amateur.</p>
          <p>{c.qualified?'Qualified for the Open and Amateur. ':''}{c.exempt>=0?'Exempt through '+tours[c.exempt].name+'. ':''}Invitations use stars. National opens and above require age 13.</p>
          <p>Fees are deducted at registration. Waitlists clear during event week. Missed spots are refunded.</p></details></div>}
    </div>
    <div className="browse-events">
      <nav className="subnav" aria-label="Filter events">
        {['Open to me','My entries','All events',...(initialWeek!=null?['Selected week']:[])].map(f=>
          <button key={f} aria-pressed={filter===f} onClick={()=>choose(f)}>{f==='Selected week'?date(initialWeek!):f}</button>)}
      </nav>
      {!s.stage&&<select aria-label="Tour level" value={level} onChange={e=>{setOffset(0);setLevel(+e.target.value)}}>
        <option value={-1}>All levels</option>{tours.map((v,i)=><option key={i} value={i}>{i+1} · {v.name}</option>)}</select>}
    </div>
    {!visible.length&&<p>{filter==='My entries'?'No registrations here yet. Choose Open to me to find an event.':'No matching events. Try All events or change the level.'}</p>}
    {visible.slice(page,page+6).map(({e,pending,entered,reason})=>{
      const route=entryRoute(c,e),wait=waitPosition(s,e)
      return <article className="tour-stop" key={e.week+'-'+e.id}>
        <Trophy {...e} tier={e.id}/>
        <div><small>{e.week===s.week?'This week · ':''}{date(e.week)} · {e.name}</small>
          <h3>{e.title}</h3><p><CourseLine t={tournamentTees(e,s.profile.age)}/></p>
          <b>{e.holes} holes · {money(e.fee)} entry · {e.travel} h travel</b>
          <details><summary>Event details &amp; prizes</summary>
            <p>{e.org} · {e.size} spots · {e.points} pts{route?' · '+route:''}</p>
            <PrizeTable tier={e.id} holes={e.holes}/></details>
        </div>
        <div className="registration-action">
          {pending?<><b>{pending.wait?'Waitlist #'+pending.wait:'Registered'}</b>
            <button onClick={()=>edit(d=>cancelBooking(d,pending.week))}>Cancel entry</button></>:
            entered?<b>Registered</b>:reason?<small>{reason==='Already entered'?'Week already booked':/^\d+ stars?$/.test(reason)?'Requires '+reason:reason}</small>:
            <><small>Enter by {date(e.deadline)}</small>
            <button className="cta" onClick={()=>{
              edit(d=>enter(d,e.id,e.week))
              choose('My entries')
              window.scrollTo(0,0)
            }}>{wait?'Join waitlist #'+wait:e.week===s.week?'Enter event':'Register'}</button></>}
        </div>
      </article>
    })}
    {visible.length>6&&<div className="actions event-pages"><button disabled={!page} onClick={()=>{setOffset(page-6);window.scrollTo(0,0)}}>Previous</button>
      <span>{page+1}–{Math.min(page+6,visible.length)} of {visible.length}</span>
      <button disabled={page+6>=visible.length} onClick={()=>{setOffset(page+6);window.scrollTo(0,0)}}>Next</button></div>}
  </>
}

function ProfilePanel({p,s}:{p:Junior;s:Season}){
  const h=s.tour.rivals[p.id]
  return <section><small>{s.stage&&!p.graduated?s.stage+' · Simulated profile':<>{p.graduated?'Graduate':'Class of '+p.graduation} · {p.age} years</>}</small>
    <h2>{p.first} {p.last}</h2>{!s.stage&&<p>{p.town}, {p.state} · {p.style} · {p.personality}</p>}
    <b>HCP {formatHandicap(p.handicap)} · Confidence {Math.round(p.confidence)}</b>
    {!s.stage&&<p>{p.commitment?'Committed to '+p.commitment:'College preferences · '+p.preferences.join(', ')}</p>}
    {h&&<p>Your record · {h.won} W / {h.lost} L / {h.tied} T</p>}
    <details><summary>Attributes</summary>{skills.map(k=><div className="line" key={k}>{k}<b>{round(p.ratings[k])}</b></div>)}</details>
    <details open><summary>{p.history.length} starts · {p.history.filter(r=>r.place===1).length} wins</summary>
      {[...p.history].reverse().map(r=><div className="line" key={r.week}>
        <div>{historyLabel(r)}<small>{date(r.week)} · {r.holes} holes</small></div><b>{r.cut?'MC':'#'+r.place} · {r.strokes}</b></div>)}</details>
  </section>
}

export function Rankings({s}:{s:Season}){
  const [scope,setScope]=useState<Scope>('National')
  const [query,setQuery]=useState(''),[page,setPage]=useState(0),[id,setId]=useState(0)
  const [archive,setArchive]=useState(false)
  const ranked=rankings(s,scope)
  const rows=archive?s.tour.players.filter(p=>p.graduated).map(p=>({id:p.id,name:nameOf(s,p.id),points:0})):ranked
  const found=rows.map((p,i)=>({...p,rank:i+1})).filter(p=>p.name.toLowerCase().includes(query.toLowerCase()))
  const rivals=Object.entries(s.tour.rivals).sort((a,b)=>b[1].won+b[1].lost+b[1].tied-a[1].won-a[1].lost-a[1].tied).slice(0,6)
  return <div className="columns"><section className="ranking">
    <h3>{archive?'Alumni':scope+' rankings'}</h3>
    <p>{archive?'Graduated players':scope==='Amateur world'?'104 weeks · weighted by field level and recency':'Rolling 52 weeks · Your rank #'+(ranked.findIndex(x=>x.me)+1)}</p>
    {!s.stage&&<select aria-label="Ranking type" value={archive?'Alumni':scope} onChange={e=>{
      setArchive(e.target.value==='Alumni')
      if(e.target.value!=='Alumni')setScope(e.target.value as Scope)
      setPage(0);setQuery('')
    }}>{[...scopes,'Alumni'].map(k=><option key={k}>{k}</option>)}</select>}
    <input aria-label="Find golfer" placeholder="Find a golfer" value={query} onChange={e=>{setPage(0);setQuery(e.target.value)}}/>
    {found.slice(page,page+20).map(r=><button key={r.id} className={'player-row '+(!r.id?'mine':'')} onClick={()=>setId(r.id)}>
      <span>{r.rank}</span><b>{r.name}</b><span>{personState(s,r.id)}</span><b>{archive?'View':r.points}</b></button>)}
    <div className="actions"><button disabled={!page} onClick={()=>setPage(page-20)}>Previous</button>
      <span>{found.length} golfers</span><button disabled={page+20>=found.length} onClick={()=>setPage(page+20)}>Next</button></div>
  </section><div>
    {id>0?<ProfilePanel p={s.tour.players[id-1]} s={s}/>:<section><h3>Your rivalries</h3>
      <p>Shared events · Wins, losses and ties</p>
      {rivals.map(([key,r])=><button key={key} className="news" onClick={()=>setId(+key)}>{nameOf(s,+key)} · {r.won}–{r.lost}–{r.tied}</button>)}
      {!rivals.length && <p>Enter your first event to start a head-to-head record.</p>}</section>}
    {id>0 && <button onClick={()=>setId(0)}>Back to rivalries</button>}
    <section><h3>Event records</h3>{Object.values(s.tour.records).map(r=>
      <div className="line" key={r.title}><div>{r.title}<small>{nameOf(s,r.id)} · {date(r.week)}</small></div><b>{r.score}</b></div>)}</section>
  </div></div>
}
function personState(s:Season,id:number){return s.stage?s.stage:id?s.tour.players[id-1].state:s.profile.state}

export function TourStats({s}:{s:Season}){
  const rounds=s.results, cuts=rounds.filter(r=>r.cut).length
  const count=rounds.reduce((n,r)=>n+r.holes,0)
  const [selected,setSelected]=useState(-1)
  const last=s.tour.archive.find(l=>l.spec.week===selected)??s.tour.last
  return <section><h3>Career tournament stats</h3>
    <p>{rounds.length} starts · {count} holes · {cuts} missed cuts · {rounds.length?pct(rounds.filter(r=>r.place===1).length/rounds.length):'–'} win rate</p>
    <p>{rounds.length?'Best 18-hole equivalent · '+Math.min(...rounds.map(r=>r.score)):'No scores yet'}</p>
    {last && <details><summary>Past leaderboards · {last.spec.title}</summary>
      <select aria-label="Past leaderboard" value={last.spec.week} onChange={e=>setSelected(+e.target.value)}>
        {[...s.tour.archive].reverse().map(v=><option key={v.spec.week} value={v.spec.week}>{date(v.spec.week)} · {v.spec.title}</option>)}
      </select>
      <LiveBoard key={last.spec.week} s={s} l={last}/></details>}
  </section>
}

