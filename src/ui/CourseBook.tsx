import { useEffect, useRef, useState } from 'react'
import { clubs, courseCard, type Club, type Design } from '../gameplay/venues.ts'
import { TourTerrain } from '../gameplay/courseTerrain.ts'
import './courseBook.css'

export function Preview({hole,terrain}:{hole:Design;terrain?:(hole:Design)=>TourTerrain}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!
    const field=terrain?terrain(hole):new TourTerrain(hole)
    const [fairway,rough,green]=hole.club.grass
    const palette={tee:'#d5efad',fairway,green,rough,fringe:'#82a356',sand:'#f3dcac',water:'#327c99',out:'#203c35'}
    const {width,height}=ctx.canvas
    const pixels=ctx.createImageData(width,height)
    const scale=Math.min((width-18)/(terrain?102:250),(height-72)/hole.run)
    const x=width/2,y=(height+hole.run*scale)/2
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const g=field.sample((i-x)/scale,(j-y)/scale)
      const color=parseInt(palette[g.surface].slice(1),16)
      const shade=Math.round(5*Math.sin(i*21+j*8)+Math.min(15,g.height*1.9))
      const n=(j*width+i)*4
      pixels.data[n]=(color>>16)+shade
      pixels.data[n+1]=(color>>8&255)+shade
      pixels.data[n+2]=(color&255)+shade
      pixels.data[n+3]=255
    }
    ctx.putImageData(pixels,0,0)
    for(const t of field.trees){
      ctx.fillStyle='#0e331a77'
      ctx.beginPath();ctx.arc(x+t.x*scale,y+t.z*scale,2.3*scale,0,Math.PI*2);ctx.fill()
    }
    const px=x+hole.pin.x*scale,py=y-hole.run*scale
    ctx.fillStyle='#fff'
    ctx.fillRect(px-1,py-25,2,26)
    ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#fa654a'
    ctx.beginPath();ctx.moveTo(px,py-26);ctx.lineTo(px+17,py-21);ctx.lineTo(px,py-15);ctx.fill()
    field.release()
  },[hole,terrain])
  return <canvas width={260} height={450} ref={canvas} aria-label={'Hole '+hole.number+' layout'}/>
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

