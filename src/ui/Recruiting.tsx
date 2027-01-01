import { formatHandicap } from '../shared/handicap.ts'
import { useState } from 'react'
import { divisions, schools, windows, type Program } from '../data/colleges.ts'
import { average,date,ended,graduation,money,type Season } from '../career/season.ts'
import { activeEvent,nameOf } from '../career/circuit.ts'
import { actions,aid,blocked,duration,fees,opportunity,outreach,performance,release,remaining,
  requirements,room,rules,saveResume,sign,target,timelineText,verbal,type Action } from '../career/recruiting.ts'
import './recruiting.css'

type Props={s:Season; edit:(fn:(draft:Season)=>void)=>void; rank:number; initial?:number}
const pages=['Discover','Targets','Résumé','Offers','Timeline & signing'] as const
type Page=typeof pages[number]
const states=[...new Set(schools.map(p=>p.state))].sort()
const unavailable=(s:Season)=>ended(s)||!!activeEvent(s)
const label=(p:Program)=>p.division+' · #'+p.rank+' · '+p.city+', '+p.state
const when=(s:Season,w:number)=>ended(s)?'Closed':remaining(s)<=w?'Open':date(graduation(s)-w)

function Crest({p}:{p:Program}){
  return <b className="crest" style={{background:p.color}} aria-hidden>{p.name.split(' ').slice(0,2).map(x=>x[0]).join('')}</b>
}
function RecordLine({s,rank}:Props){
  const stats=performance(s)
  return <div className="record">{[
    ['Class',s.profile.graduation],['National','#'+rank],['Last 8 avg',average(s)??'—'],
    ['Improved',s.results.length>8?(stats.trend>0?'+':'')+stats.trend.toFixed(1):'—'],
    ['Points',stats.points],['GPA',s.gpa.toFixed(2)]
  ].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
}
function Correspondence({s,edit,i}:Props & {i:number}){
  const c=s.schools[i],p=schools[i],last=s.results.at(-1)
  const [action,setAction]=useState<Action>(c.intro==null?'Introduction':last&&c.lastResult!==last.week?'Send results':'Coach conversation')
  const [draft,setDraft]=useState<Partial<Record<Action,string>>>({})
  const [sent,setSent]=useState('')
  const trip=duration(action),issue=blocked(s,i,action)
  const prompt=action==='Introduction'?'Coach '+p.coach.split(' ').at(-1)+', I’m '+s.profile.first+' '+s.profile.last+' from '+s.profile.town+', '+s.profile.state+'. I’d love to play for '+p.name+' in '+s.profile.graduation+'. Could you review my profile?':
    action==='Send results'?'Here’s my latest tournament result. I’d appreciate your feedback.':'How can I earn a spot on your travel team?'
  const message=draft[action]??prompt
  return <div className="contact">
    <div className="line"><b>Coach {p.coach}</b>
      <select aria-label="Recruiting activity" value={action} onChange={e=>{setAction(e.target.value as Action);setSent('')}}>
        {actions.map(a=><option key={a}>{a}</option>)}
      </select></div>
    {trip?<p>{action==='Camp'?'Skills clinic and evaluation':'Campus tour and staff meeting'} · {trip} h · {money(fees(s,i,action))} this week</p>:
      <><textarea aria-label="Message to coach" rows={3} maxLength={400} value={message} onChange={e=>{setDraft({...draft,[action]:e.target.value});setSent('')}}/>
      {action==='Introduction'&&<small>{s.recruiting.resume?'Résumé attached':'Create a résumé before sending to attach it automatically.'}</small>}
      {action==='Send results'&&last&&<small>Attached · {last.title} · {last.strokes} strokes · #{last.place} of {last.field}</small>}</>}
    <div className="actions"><button className="cta" disabled={!!issue||(!trip&&!message.trim())} onClick={()=>{
      edit(d=>outreach(d,i,action,message))
      setSent((trip?'Attended':'Sent')+' · '+action+' · '+date(s.week))
    }}>{issue||(trip?'Attend '+action.toLowerCase():'Send to coach')}</button>
      <small>Replies · {when(s,rules(i).contact)}</small></div>
    <small role="status">{sent}</small>
    <details><summary>Program history · {c.observations} scouting visits</summary>
      <Log s={s} program={i}/></details>
  </div>
}
function Log({s,program}:{s:Season;program?:number}){
  const items=s.recruiting.timeline.filter(item=>program==null||item.program===program)
  return <>{!items.length && <p>Add a target or introduce yourself to start your recruiting history.</p>}
    {items.map((item,k)=><div className="entry" key={k}><small>{date(item.week)} {item.program!=null?' · '+schools[item.program].name:''}</small>
      <b>{item.title}</b><div>{timelineText(item)}</div></div>)}</>
}
function ProfileCard(props:Props & {i:number}){
  const {s,edit,i}=props,p=schools[i],c=s.schools[i],stats=performance(s)
  const needs=requirements(s,i,stats)
  return <section id="program">
    <div className="school-head"><Crest p={p}/><div><small>{label(p)}</small><h3>{p.name}</h3></div>
      <button disabled={unavailable(s)||s.recruiting.verbal===i} onClick={()=>edit(d=>target(d,i))}>{c.target?'Remove target':'+ Add to targets'}</button></div>
    <div className="bar"><div>Coach interest · reviewed weekly<b>{c.interest} / 100</b></div><meter min={0} max={100} value={c.interest}/></div>
    <details><summary>Program ratings &amp; available spots</summary><div className="ratings">{[
      ['Prestige',p.prestige],['Academics',p.academic],['Facilities',p.facilities],
      ['Coaching',p.coaching],['Development',p.development],['Spots left',room(s,i)+' / '+p.needs]
    ].map(([k,v])=><div key={k}>{k} <b>{v}</b></div>)}</div>
    </details>
    <b>{opportunity(p,stats.avg)} · {money(p.tuition)} / year</b>
    <small>{rules(i).athletic?'Athletic aid available up to '+Math.min(100,aid(s,i))+'% of tuition':'Academic aid only'} · {p.years} years</small>
    <details><summary>Roster & competing recruits</summary>
      <p>{s.profile.graduation} class · {c.rivals.map(id=>nameOf(s,id)).join(', ')||'No competitors committed'}{s.recruiting.verbal===i?' · Your place reserved':''}</p>
      {p.roster.map((r,k)=><div className="player" key={k}><span>{k+1}. {r.name}</span><small>Year {r.year}</small><b>{r.average.toFixed(1)}</b></div>)}</details>
    <div className="benchmark"><b>{c.award?'Offer received':needs.length?'Still needed · '+needs.join(' / '):'Performance targets met'}</b>
      <small>Offers · {when(s,rules(i).offer)} · Introduction and 60 interest required</small>
      <small>Target average ≤ {p.average} · {p.gpa.toFixed(2)} GPA · {p.points} pts</small></div>
    <Correspondence {...props}/>
  </section>
}
function Search(props:Props & {targets:boolean}){
  const {s,targets,initial}=props
  const [query,setQuery]=useState(''),[div,setDiv]=useState(''),[state,setState]=useState(''),[fit,setFit]=useState('')
  const [selected,select]=useState(initial??0)
  const [offset,from]=useState(initial?Math.floor(initial/6)*6:0)
  const stats=performance(s)
  const matches=schools.filter(p=>(!targets||s.schools[p.id].target)&&(!div||p.division===div)&&
    (!state||p.state===state)&&[p.name,p.coach,p.city].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&
    (!fit||(fit==='Athletic aid'?aid(s,p.id)>0&&room(s,p.id):fit==='Travel team'?stats.avg<=p.roster[4].average:
      fit==='Meet benchmarks'?!requirements(s,p.id,stats).length:room(s,p.id)>0)))
  const start=Math.min(offset,Math.max(0,Math.floor((matches.length-1)/6)*6))
  const visible=matches.slice(start,start+6)
  const chosen=visible.find(p=>p.id===selected)??visible[0]
  return <div className="scouting">
    <section className="directory">
      <h3>{targets?"Your schools":"Find a program"}</h3>
      <div className="filters">
        <input aria-label="College search" placeholder="Search schools, cities or coaches" type="search" value={query} onChange={e=>{setQuery(e.target.value);from(0)}}/>
        <select aria-label="Division" value={div} onChange={e=>{setDiv(e.target.value);from(0)}}><option value="">All divisions</option>{divisions.map(d=><option key={d}>{d}</option>)}</select>
        <select aria-label="State" value={state} onChange={e=>{setState(e.target.value);from(0)}}><option value="">All states</option>{states.map(k=><option key={k}>{k}</option>)}</select>
        <select aria-label="Fit" value={fit} onChange={e=>{setFit(e.target.value);from(0)}}><option value="">All fits</option>{['Open spots','Meet benchmarks','Travel team','Athletic aid'].map(k=><option key={k}>{k}</option>)}</select>
      </div>
      <div className="line"><b>{matches.length} program{matches.length===1?'':'s'}</b><small>Interest</small></div>
      {!chosen&&<p>{targets?'Add a school in Discover or broaden your search.':'No matches. Try fewer filters.'}</p>}
      {visible.map(p=><button key={p.id} className="pick" aria-pressed={chosen===p} onClick={()=>{
        select(p.id)
        if(window.innerWidth<=1120)document.getElementById('program')?.scrollIntoView({block:'start'})
      }}><Crest p={p}/><span>{s.schools[p.id].target?'★ ':''}{p.name}<small>{label(p)}</small></span>
        <b>{s.schools[p.id].interest}%</b></button>)}
      <div className="line"><button disabled={start===0} onClick={()=>from(start-6)}>Previous</button>
        <small>{chosen?start+1+'–'+(start+visible.length)+' of '+matches.length:'0 results'}</small>
        <button disabled={start+6>=matches.length} onClick={()=>from(start+6)}>Next</button></div>
    </section>
    {chosen&&<ProfileCard {...props} key={chosen.id} i={chosen.id}/>}
  </div>
}

function Resume({s,edit}:Props){
  const p=s.profile,r=s.recruiting.resume
  const [goal,setGoal]=useState(r?.goal??''),[bio,setBio]=useState(r?.bio??'')
  return <div className="columns"><section><h3>Recruiting résumé</h3>
    <p>New introductions include your saved résumé. Your tournament record updates automatically.</p>
    <label>College goals<input maxLength={120} placeholder="What are you looking for in a team?" value={goal} onChange={e=>setGoal(e.target.value)}/></label>
    <label>Player statement<textarea rows={5} maxLength={360} value={bio} placeholder="Tell coaches about your game and your goals." onChange={e=>setBio(e.target.value)}/></label>
    <div className="actions"><button className="cta" disabled={unavailable(s)||!goal.trim()||(goal.trim()===r?.goal&&bio.trim()===r?.bio)}
      onClick={()=>edit(d=>saveResume(d,bio,goal))}>Save résumé</button>{r&&<small>Saved {date(r.week)}</small>}</div>
  </section><section><small>{p.town}, {p.state} · Class of {p.graduation}</small><h3>{p.first} {p.last}</h3>
    <p>{p.hand}-handed · {p.archetype} · {formatHandicap(s.handicap)} handicap</p>
    <b>{goal}</b><p>{bio}</p>
    <h3>Recent finishes</h3>
    {!s.results.length&&<p>No tournament finishes yet.</p>}
    {s.results.slice(-5).reverse().map(r=><div className="line" key={r.week}><div>{r.title}<small>{r.holes} holes · Level {r.tier+1}</small></div><b>#{r.place} · {r.strokes}</b></div>)}
  </section></div>
}
function Offers({s,edit,go}:Props & {go:(page:Page)=>void}){
  const list=schools.filter(p=>s.schools[p.id].award).sort((a,b)=>s.schools[a.id].award!.net-s.schools[b.id].award!.net)
  const held=s.recruiting.verbal
  return <section><h3>Compare packages</h3>
    <p>{list.length?'Sorted by annual tuition after aid. A verbal commitment holds one spot. Other recruits can fill unreserved places.':'Introduce yourself, meet program benchmarks and build 60 interest. Coaches review your file each week during their offer window.'}</p>
    {!list.length&&<button onClick={()=>go('Discover')}>Explore programs →</button>}
    <div className="package-grid">{list.map(p=>{
      const a=s.schools[p.id].award!
      return <div key={p.id} className="package">
        <Crest p={p}/><h3>{p.name}</h3><small>{label(p)}</small>
        {[
          ['Tuition',money(p.tuition)],['Athletic',a.athletic+'%'],['Academic',a.academic+'%'],['Annual cost',money(a.net)],
          [p.years+' years',money(a.net*p.years)],['Role',a.role],['Development',p.development],['Sign from',date(graduation(s)-rules(p.id).signing)]
        ].map(([k,v])=><div className="line" key={k}><span>{k}</span><b>{v}</b></div>)}
        {held===p.id?<button onClick={()=>go('Timeline & signing')}>Verbal · Review signing →</button>:
          <button className="cta" disabled={unavailable(s)||held!=null} onClick={()=>{edit(d=>verbal(d,p.id));go('Timeline & signing')}}>Verbally commit</button>}
      </div>
    })}</div>
    {held!=null&&<p>To switch schools, reopen recruitment on the signing screen.</p>}
  </section>
}
function Signing({s,edit}:Props){
  const i=s.recruiting.verbal
  const p=i!=null?schools[i]:undefined,a=i!=null?s.schools[i].award:undefined
  const final=s.recruiting.college
  const wins=s.results.filter(r=>r.place===1).length
  const top=s.results.filter(r=>r.place<=10&&!r.cut).length
  return <>
    {p&&a&&<section className="decision">
      <Crest p={p}/><small>{final?'Signed · '+date(final.signedWeek):'Verbal commitment'} · {label(p)}</small>
      <h2>{s.profile.first} {s.profile.last} → {p.name}</h2>
      <p>{a.role} · {a.athletic}% athletic + {a.academic}% academic · {money(a.net)} / year</p>
      {final?<><b>{s.results.length} starts · {wins} wins · {top} top tens · {s.history.length} weeks on tour</b>
        <p>From {s.profile.town} to {p.city}. You started with a {formatHandicap(s.profile.handicap)} handicap and signed at {formatHandicap(s.handicap)} with a {s.gpa.toFixed(2)} GPA. Your junior record is complete.</p></>:
        <><small>Signing · {when(s,rules(p.id).signing)} · Minimum GPA {p.gpa} · Signing ends your junior career.</small>
          <div className="actions"><button className="cta" disabled={unavailable(s)||remaining(s)>rules(p.id).signing||s.gpa<p.gpa}
            onClick={()=>{if(window.confirm('Sign with '+p.name+' and finish your junior career? This decision is final.'))edit(d=>sign(d,p.id))}}>Finalize commitment</button>
            <button disabled={unavailable(s)} onClick={()=>{if(window.confirm('Release your reserved spot? Another recruit may take it.'))edit(release)}}>Reopen recruitment</button></div></>}
    </section>}
    {!final&&<section><h3>Class of {s.profile.graduation} · Recruiting calendar</h3>
      <p>Introductions and camps can begin at any age. Compare offers and commit verbally before signing by graduation on {date(graduation(s))}.</p>
      <div className="calendar-scroll"><table><thead><tr>{['Division','Replies','Visits','Offers','Signing','Starts','Athletic aid'].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{divisions.map(d=>{const r=windows[d]
          return <tr key={d}><th>{d}</th>{[r.contact,r.visit,r.offer,r.signing].map((w,j)=><td key={j}>{when(s,w)}</td>)}<td>{r.starts}</td><td>{r.athletic?'Yes':'No'}</td></tr>
        })}</tbody></table></div>
    </section>}
    <section><h3>Recruiting timeline</h3><Log s={s}/></section>
  </>
}
export function Recruiting(props:Props){
  const {s,initial}=props
  const [page,go]=useState<Page>(s.recruiting.verbal!=null&&initial==null?'Timeline & signing':'Discover')
  const targets=s.schools.filter(c=>c.target).length,offers=s.schools.filter(c=>c.award).length
  const introduced=s.schools.filter(c=>c.target&&c.intro!=null).length
  const [next,hint]:[Page,string]=s.signed!=null?['Timeline & signing','Signed with '+schools[s.signed].name]:
    ended(s)?['Timeline & signing','Recruiting is complete. Review your timeline.']:
    s.recruiting.verbal!=null?['Timeline & signing','Check the signing window for '+schools[s.recruiting.verbal].name+'.']:
    offers?['Offers','Compare costs, playing time and scholarships before committing.']:
    !s.recruiting.resume?['Résumé','Write a short player profile so coaches can get to know you.']:
    !targets?['Discover','Choose a school below, then add it to your targets.']:
    introduced<targets?['Targets','Introduce yourself to your target coaches.']:
    ['Targets','Send fresh tournament results to build coach interest.']
  return <div className="recruit">
    <div className="recruit-guide">
      <div><small>Class of {s.profile.graduation} · {introduced} of {targets} target coaches contacted</small>
        <b>{hint}</b></div>
      {page!==next&&<button className="cta" onClick={()=>go(next)}>{next} →</button>}
    </div>
    <details><summary>Your recruiting profile</summary><RecordLine {...props}/></details>
    <nav className="subnav" aria-label="Recruiting">{pages.map(k=><button key={k} aria-pressed={page===k} onClick={()=>go(k)}>
      {k}{k==='Offers'?' · '+offers:k==='Targets'?' · '+targets:''}</button>)}</nav>
    {(page==='Discover'||page==='Targets')&&<Search key={page} {...props} targets={page==='Targets'}/>}
    {page==='Résumé'&&<Resume {...props}/>}
    {page==='Offers'&&<Offers {...props} go={go}/>}
    {page==='Timeline & signing'&&<Signing {...props}/>}
    <small className="notice">Fictional recruiting rules. Messages stay within your career.</small>
  </div>
}

