import { useState } from 'react'
import { iconicTerrain, iconicVenues, shinnecockOpen, type IconicVenue } from '../data/iconic.ts'
import { rankingUrl } from '../data/iconicCards.ts'
import { Preview } from './CourseBook.tsx'
import './iconic.css'

type Props={
  play:(venue:IconicVenue,hole:number)=>void
  original:()=>void
  originalName:string
  back:()=>void
  tour:()=>void
}

const yards=(n:number)=>n.toLocaleString('en-US')+' yd'
const rank=(n:number)=>String(n).padStart(2,'0')
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'')

export function IconicCourses({play,original,originalName,back,tour}:Props){
  const [selected,select]=useState(iconicVenues[0])
  const [openTees,setOpenTees]=useState(true)
  const [index,setIndex]=useState(0)
  const [query,search]=useState('')
  const matches=iconicVenues.filter(({card})=>
    normalize(card.name+card.city+card.landscape).includes(normalize(query)))
  const shinnecock=selected.rank===shinnecockOpen.rank
  const venue=shinnecock&&openTees?shinnecockOpen:selected
  const {card,holes}=venue
  const hole=holes[index]
  const total=holes.reduce((sum,h)=>sum+h.yards,0)
  const par=holes.reduce((sum,h)=>sum+h.par,0)
  const change=(v:IconicVenue)=>{select(v);setIndex(0)}
  return <main className="iconic">
    <header>
      <button onClick={back}>← Main menu</button>
      <h1>Quick Play</h1>
      <button onClick={original}>Play {originalName}</button>
      <button onClick={tour}>Tour courses →</button>
    </header>
    <div className="iconic-body">
      <section className="iconic-list">
        <h2>Iconic Courses</h2>
        <small>World top 20 · 2025–26</small>
        <input type="search" aria-label="Find iconic courses" placeholder="Search courses or locations" value={query}
          onChange={e=>{
            const q=e.target.value
            search(q)
            const next=iconicVenues.find(({card:c})=>normalize(c.name+c.city+c.landscape).includes(normalize(q)))
            if(q&&next&&next!==selected)change(next)
          }}/>
        <div className="iconic-scroll">{matches.map(v=>
          <button key={v.rank} aria-pressed={v===selected} onClick={()=>change(v)}>
            <b>{rank(v.rank)}</b><span>{v.card.name}<small>{v.card.city}</small></span>
          </button>)}
          {!matches.length&&<p>No matches. <button onClick={()=>search('')}>Clear search</button></p>}
        </div>
      </section>
      <section className="iconic-card">
        <article>
          <small>World No. {selected.rank} &nbsp; / &nbsp; {card.city}</small>
          <h2>{card.name}</h2>
          <strong>18 holes &nbsp; · &nbsp; Par {par} &nbsp; · &nbsp; {yards(total)}</strong>
          <p>{card.notes}</p>
          <div className="iconic-tees"><small>Starting hole</small>{shinnecock?
            <select aria-label="Shinnecock Hills tees" value={openTees?'open':'back'}
              onChange={e=>setOpenTees(e.target.value==='open')}>
              <option value="open">2026 U.S. Open</option>
              <option value="back">Back (Red)</option>
            </select>:<span>{card.tee} tees</span>}</div>
          <div className="iconic-holes">{holes.map((h,i)=>
            <button key={i} aria-label={'Hole '+h.number+', par '+h.par+', '+h.yards+' yards'}
              aria-pressed={index===i} onClick={()=>setIndex(i)}>{h.number}</button>)}</div>
          <div aria-live="polite">
            <small>Hole {rank(hole.number)} &nbsp; · &nbsp; Par {hole.par} &nbsp; · &nbsp; {yards(hole.yards)}</small>
            <h3>{hole.feature}</h3>
            <span>{card.landscape} · {hole.water?'Water in play':hole.approach==='open'?'Open approach':hole.approach}</span>
          </div>
          <button className="cta" onClick={()=>play(venue,index)}>
            {index===0?'Play 18 holes':'Play from hole '+hole.number} <span>→</span>
          </button>
          <footer>3D recreation · Estimated terrain and trees
            <div><a href={card.scorecard} target="_blank" rel="noreferrer">Scorecard</a>
              {card.guide!==card.scorecard&&<a href={card.guide} target="_blank" rel="noreferrer">Course guide</a>}
              <a href={rankingUrl} target="_blank" rel="noreferrer">GOLF ranking</a></div>
          </footer>
        </article>
        <figure>
          <Preview hole={hole} terrain={iconicTerrain}/>
          <figcaption>{rank(hole.number)} &nbsp; / &nbsp; {yards(hole.yards)}</figcaption>
        </figure>
      </section>
    </div>
  </main>
}
