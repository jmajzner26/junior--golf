import { useEffect, useRef, useState } from 'react'
import { clubs, spine, courseCard, type Club, type Design } from '../gameplay/venues.ts'
import { aerial } from './aerial.ts'
import { ScenicTerrain } from '../data/scenery.ts'
import type { TourTerrain } from '../gameplay/courseTerrain.ts'
import './courseBook.css'

export function Preview({hole,terrain}:{hole:Design;terrain?:(hole:Design)=>TourTerrain}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!
    const field=terrain?terrain(hole):new ScenicTerrain(hole)
    try{
      const {width,height}=ctx.canvas
      const path=Array.from({length:31},(_,i)=>spine(hole,i/30))
      const lo=Math.min(...path),hi=Math.max(...path)
      const cx=(lo+hi)/2,cz=-hole.run/2
      const scale=Math.min(width/(hi-lo+Math.max(74,hole.width*2+36)),height/(hole.run+64))
      aerial(ctx,field,cx,cz,scale)
      const px=width/2+(hole.pin.x-cx)*scale,py=height/2+(hole.pin.z-cz)*scale
      const tx=width/2+(hole.tee.x-cx)*scale,ty=height/2+(hole.tee.z-cz)*scale
      ctx.save()
      ctx.shadowColor='#10201a';ctx.shadowBlur=5;ctx.shadowOffsetY=2
      ctx.fillStyle='#fff'
      ctx.fillRect(px-1.5,py-32,3,33)
      ctx.beginPath();ctx.arc(tx,ty,6,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#ff513b'
      ctx.beginPath();ctx.moveTo(px,py-32);ctx.lineTo(px+23,py-25);ctx.lineTo(px,py-18);ctx.fill()
      ctx.restore()
    }finally{field.release()}
  },[hole,terrain])
  return <canvas width={364} height={630} ref={canvas} aria-label={'Hole '+hole.number+' layout'}/>
}

export function CourseBook({play,back}:{play:(club:Club,index:number)=>void;back:()=>void}){
  const [club,setClub]=useState(clubs[0])
  const [index,setIndex]=useState(0)
  const [filter,setFilter]=useState('')
  const card=courseCard(club),hole=card[index]
  const matches=clubs.filter(c=>(c.name+' '+c.city+' '+c.region).toLowerCase().includes(filter.trim().toLowerCase()))
  return <main className="book">
    <header><button onClick={back}>← Main menu</button><strong>ROAD TO <i>D1</i></strong></header>
    <div className="book-body">
      <section className="host-list">
        <h1>Tour courses</h1>
        <input type="search" aria-label="Search courses" placeholder="Course, city or landscape" value={filter}
          onChange={e=>setFilter(e.target.value)}/>
        <div>{matches.map(v=><button key={v.id} aria-pressed={club===v} onClick={()=>setClub(v)}>
          <span style={{background:v.grass[0]}}/><div>{v.name}<small>{v.city} · {v.region}</small></div>
        </button>)}{!matches.length&&<p>No matching courses.</p>}</div>
      </section>
      <section className="book-card">
        <div className="hole-info">
          <small>{club.city} &nbsp; / &nbsp; {club.region}</small>
          <h2>{club.name}</h2>
          <p>18 holes · Par {card.reduce((n,h)=>n+h.par,0)} · {card.reduce((n,h)=>n+h.yards,0).toLocaleString('en-US')} yd</p>
          <div className="hole-index">{card.map((v,n)=><button aria-label={'Hole '+v.number} key={n} aria-pressed={n===index}
            onClick={()=>setIndex(n)}>{v.number}</button>)}</div>
          <small>Hole {hole.number} &nbsp; / &nbsp; Par {hole.par} &nbsp; / &nbsp; {hole.yards} yd</small>
          <h3>{hole.feature}</h3>
          <p>{hole.approach} · {hole.water?'Water in play':'Dry layout'} · {hole.width<16?'Narrow':hole.width>19?'Wide':'Medium'} fairway</p>
          <button className="cta" onClick={()=>play(club,index)}>Play from hole {hole.number} →</button>
        </div>
        <Preview hole={hole}/>
      </section>
    </div>
  </main>
}

