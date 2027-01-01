import { useEffect,useRef,useState } from 'react'
import { attributes,catalog,levels,positions,slots,stock,type Item,type SlotId } from '../data/clubs.ts'
import { equipment } from '../data/career.ts'
import { fitItem,fitted,owned,purse,tune,wallet,type Reward } from '../career/equipment.ts'
import { buy,careerBag,cost,date,ended,gearLock,money,type Finish,type Season } from '../career/season.ts'
import { activeEvent } from '../career/circuit.ts'
import { display } from '../shared/units.ts'
import './equipment.css'

type Props={s:Season;edit:(fn:(d:Season)=>void)=>void}
const coins=(n:number)=>n.toLocaleString('en-US')+' coins'
const change=(n:number)=>(n>0?'+':'')+n
const localWin=purse(0,18,1,18).total
function ClubArt({c}:{c:Item}){
  const accent=['#899eab','#68bfac','#7bb4f6','#ec9163','#75d1ad','#efc978'][c.level]
  const wood=c.slot==='D'||c.slot==='3W'||c.slot==='5W'||c.hybrid
  return <svg className="club-art" viewBox="0 0 230 160" aria-hidden="true">
    <defs>
      <linearGradient id="steel" x1="0" y1="0" x2="1" y2=".35">
        <stop stopColor="#5a7483"/><stop offset=".24" stopColor="#eef5fa"/><stop offset=".52" stopColor="#879fa9"/><stop offset=".84" stopColor="#dee8ed"/><stop offset="1" stopColor="#647885"/>
      </linearGradient>
      <linearGradient id="carbon" x2=".25" y2="1"><stop stopColor="#687f91"/><stop offset=".4" stopColor="#233443"/><stop offset="1" stopColor="#09141e"/></linearGradient>
      <pattern id="mill" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 1H5" stroke="#00101c" strokeWidth="1.5" opacity=".65"/></pattern>
    </defs>
    <ellipse cx="110" cy="145" rx="81" ry="7" fill="#000" opacity=".25"/>
    <g transform="rotate(-10 100 100)">
      <path d="M42 91L22 -30" stroke="url(#steel)" strokeWidth="10"/>
      <path d="M42 91L35 48" stroke="#141f2a" strokeWidth="15"/>
      <path d="M36 54L37 59" stroke={accent} strokeWidth="16"/>
      {wood?<g>
        <path d="M30 83Q26 61 56 57C125 10 190 35 198 73Q207 114 153 132Q97 146 46 111Z" fill="url(#carbon)" stroke="#acbbc1" strokeWidth="2"/>
        <path d="M54 68Q120 26 176 54Q191 62 188 81L160 113Q102 121 64 99Z" fill="url(#mill)"/>
        <path d="M47 73Q98 140 180 96L158 121Q91 139 47 90Z" fill="url(#steel)"/>
        <path d="M64 68Q135 26 184 68L151 58Q108 52 64 68" fill={accent}/>
        <path d="M45 80Q103 147 182 94" stroke={accent} strokeWidth="3" fill="none"/>
        <circle cx="125" cy="120" r="9" fill="#0a1e2d" stroke="#9ba8ac" strokeWidth="2"/><circle cx="125" cy="120" r="4" fill={accent}/>
      </g>:c.slot==='P'?<g>
        <path d="M38 74H190L177 123H137L133 99H92L88 123H51Z" fill="url(#carbon)" stroke="#a4b6be" strokeWidth="2"/>
        <rect x="29" y="61" width="168" height="33" rx="6" fill="url(#steel)"/>
        <rect x="36" y="65" width="154" height="25" rx="4" fill="url(#mill)"/>
        <path d="M66 94V113M160 94V113" stroke={accent} strokeWidth="5"/>
        <path d="M114 61V95" stroke="#fff" strokeWidth="3"/>
      </g>:<g>
        <path d="M32 61L49 58Q61 81 85 76L175 44Q205 41 196 93L188 127Q104 140 60 117Q41 105 32 61" fill="url(#steel)"/>
        <path d="M60 91L176 60Q187 58 181 90L173 113Q90 123 60 91" fill="url(#carbon)"/>
        <path d="M77 96L175 70L164 91L98 103Z" fill="url(#mill)"/>
        <path d="M76 100Q135 125 175 95" stroke={accent} strokeWidth="4" fill="none"/>
      </g>}
    </g>
  </svg>
}
export function PrizeTable({tier,holes}:{tier:number;holes:number}){
  return <div className="prizes">
    <b>Top five · Tournament coins</b>
    <div>{[1,2,3,4,5].map(place=><span key={place}><small>#{place}</small><strong>{purse(tier,holes,place,holes).total}</strong></span>)}</div>
    <p>Full play pays the amounts above. Full simulation pays 15% rounded down to whole coins. Mixed play scales with the holes you complete.</p>
  </div>
}
export function Receipt({r}:{r:Reward}){
  return <div className="receipt">
    <div><span>Top-five finish</span><b>{r.base}</b></div>
    {!!r.field&&<div><span>Event level</span><b>+{r.field}</b></div>}
    {!!r.length&&<div><span>{r.holes}-hole adjustment</span><b>{change(r.length)}</b></div>}
    <div><span>Simulated holes · {r.holes-r.manual} of {r.holes}</span><b>{r.discount?'−'+r.discount:0}</b></div>
    <div><b>Prize earned</b><strong>{coins(r.total)}</strong></div>
    {!r.base&&<small>Finish in the top five and make the cut to earn coins.</small>}
  </div>
}
export function ResultDialog({s,result,close,shop}:{s:Season;result:Finish;close:()=>void;shop:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const modal=ref.current!
    modal.showModal()
    return ()=>modal.close()
  },[])
  return <dialog ref={ref} className="prize-dialog" aria-label="Tournament results" onCancel={close}>
    <div className="finish-head"><small>Official result · {date(result.week)}</small>
      <h2>{result.title}</h2><h3>{result.cut?'Missed cut':'#'+result.place+' of '+result.field} · {result.strokes} strokes</h3>
      <span>+{result.points} ranking points · +{result.stars} entry stars · +{result.xp} XP</span></div>
    <div className="finish-body">
      {result.reward&&<Receipt r={result.reward}/>}
      {result.points===1&&!result.cut&&<small>Ranking points scale with field position. One point is the minimum for a completed finish.</small>}
      <p>Club balance · <b>{coins(wallet(s).balance)}</b></p>
      <div className="actions"><button className="cta" onClick={close}>Continue</button><button onClick={shop}>Pro shop →</button></div>
    </div>
  </dialog>
}

export function Equipment({s,edit}:Props){
  const [tab,setTab]=useState('Pro shop')
  const [slot,choose]=useState<SlotId>('D')
  const [order,sort]=useState('Overall')
  const [affordable,filter]=useState(false)
  const [id,select]=useState('')
  const [note,setNote]=useState('')
  const ref=useRef<HTMLDivElement>(null)
  const {balance,earned,spent}=wallet(s)
  const locked=ended(s)||!!activeEvent(s)
  const bag=careerBag(s)
  const spec=(item:Item)=>tune(bag.find(c=>c.id===item.slot)!,item)
  const range=(item:Item)=>display(spec(item).range,item.slot==='P')
  const current=fitted(s,slot)
  const value=(item:Item)=>order==='Overall'?item.overall:order==='Price'?-item.price:item.ratings[order as keyof Item['ratings']]
  const items=catalog.filter(c=>c.slot===slot&&(!affordable||owned(s,c)||c.price<=balance)).sort((a,b)=>value(b)-value(a))
  const chosen=items.find(c=>c.id===id)??items[0]
  const costLeft=chosen.price-balance
  const inBag=chosen===current,have=owned(s,chosen)
  const setSlot=(key:SlotId)=>{choose(key);select('');setNote('');setTab('Pro shop')}
  function inspect(c:Item){
    select(c.id);setNote('')
    if(window.innerWidth<1060)ref.current?.scrollIntoView({block:'start'})
  }
  const label=chosen.hybrid?'4 Hybrid':slots[slot].split(' /')[0]
  return <div className="outfit">
    <div className="shop-head">
      <div><small>Tournament balance</small><strong>{coins(balance)}</strong></div>
      <nav>{['Pro shop','My bag','Fitting','Activity'].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>{setTab(k);setNote('')}}>{k}</button>)}</nav>
    </div>
    {tab==='Pro shop'&&<>
      <div className="slot-nav">{positions.map(k=><button key={k} aria-pressed={slot===k} title={slots[k]} onClick={()=>setSlot(k)}>{k==='D'?'Driver':k==='P'?'Putter':k==='4I'?'4I/H':k}</button>)}</div>
      <div className="showroom">
        <div className="rack">
          <div className="line"><h3>{slots[slot]}</h3>
            <select aria-label="Sort models" value={order} onChange={e=>{sort(e.target.value);select('');setNote('')}}>{['Overall','Price',...attributes].map(k=><option key={k}>{k}</option>)}</select></div>
          <label><input type="checkbox" checked={affordable} onChange={e=>{filter(e.target.checked);select('');setNote('')}}/> Affordable & owned only</label>
          <div className="rack-list">{items.map(c=><button className="model" key={c.id} aria-pressed={c===chosen} onClick={()=>inspect(c)}>
            <b>{c.overall}</b><span><small>{c.brand} · {levels[c.level]}</small>{c.model}</span>
            <span>{c===current?'In bag':owned(s,c)?'Owned':coins(c.price)}</span>
          </button>)}</div>
        </div>
        <div className="showcase" ref={ref}>
          <div className="model-art"><div><small>{label} · Lv {chosen.level} / {levels[chosen.level]}</small>
            <h3>{chosen.brand}</h3><h2>{chosen.model}</h2>
            <b>{chosen.overall} OVR</b></div><ClubArt c={chosen}/></div>
          <div className="compare">
            <small>Compared with {current.brand} {current.model} · {current.overall} OVR</small>
            {attributes.map(k=>{
              const score=chosen.ratings[k],delta=score-current.ratings[k]
              return <div className="rating" key={k}><span>{k}</span><div><i style={{width:score+'%'}}/><em style={{left:current.ratings[k]+'%'}}/></div>
                <b>{score}</b><strong className={delta<0?'loss':''}>{delta?change(delta):'—'}</strong></div>
            })}
            <div className="line"><b>{slot==='P'?'Full roll':'Stock carry'}</b><span>{range(current)} → <b>{range(chosen)}</b></span></div>
            <small>{slot==='P'?'Spin represents roll stability on off-center putts.':slot==='D'?'Higher spin control reduces excess driver backspin.':'Higher spin improves stopping power.'} Ratings are game values.</small>
            <div className="actions">
              <button className="cta" disabled={locked||inBag||!have&&costLeft>0} onClick={()=>{
                edit(d=>fitItem(d,chosen.id))
                setNote(chosen.model+' equipped'+(have?'':' · '+coins(chosen.price)+' spent'))
              }}>{locked?'Bag locked':inBag?'In bag':have?'Equip':costLeft>0?coins(costLeft)+' short':'Buy & equip · '+coins(chosen.price)}</button>
              {current.price>0&&<button disabled={locked} onClick={()=>{edit(d=>fitItem(d,stock(slot).id));setNote('Standard club equipped')}}>Use stock</button>}
            </div>
            <small role="status">{note}</small>
            {!have&&costLeft>0&&<div className="saving"><progress max={chosen.price} value={balance}/><small>{coins(chosen.price)} · {Math.ceil(costLeft/localWin)} more local 18-hole {costLeft>localWin?'wins':'win'} at full play</small></div>}
          </div>
        </div>
      </div>
      <p>Top-five finishes earn coins. A local 18-hole win pays {localWin} for full play or {purse(0,18,1,0).total} for full simulation. Each purchase fits one club and stays in your locker.</p>
    </>}
    {tab==='My bag'&&<section><h3>Playing set · 14 clubs</h3>
      {positions.map(k=>{
        const c=fitted(s,k)
        return <div className="line" key={k}><div><b>{c.hybrid?'4H':k} · {c.brand} {c.model}</b>
          <small>{levels[c.level]} · {c.overall} OVR · {range(c)} {k==='P'?'roll':'carry'}</small></div>
          <button onClick={()=>{filter(false);setSlot(k);select(c.id)}}>Compare</button></div>
      })}</section>}
    {tab==='Fitting'&&<section><h3>Fitting & training · {money(s.cash)}</h3>
      <p>One-time services use your family budget and unlock by level and starts. The range challenge unlocks the driver fitting early. Their bonuses stay with you when you switch models.</p>
      {equipment.map((item,i)=><div className="line" key={item.name}><div><b>{item.name}</b><small>+{item.boost} {item.effect}</small></div>
        <button disabled={locked||!!gearLock(s,i)||s.gear.includes(i)||s.cash<cost(s.plan)+item.cost} onClick={()=>edit(d=>buy(d,i))}>
          {s.gear.includes(i)?'Applied':gearLock(s,i)||'Buy '+money(item.cost)}</button></div>)}
    </section>}
    {tab==='Activity'&&<section>
      <h3>Lifetime · {coins(earned)} earned · {coins(spent)} spent</h3>
      <p>Coins carry over each season. Ranking points and family funds are tracked separately.</p>
      {s.locker.purchases.map(p=>{
        const item=catalog.find(c=>c.id===p.id)!
        return <div className="line" key={p.id}><div>{item.brand} {item.model} · {item.slot}<small>{date(p.week)}</small></div><b>−{coins(p.price)}</b></div>
      })}
      {s.results.slice().reverse().map(r=>r.reward&&<details key={r.week}>
        <summary>{date(r.week)} · {r.title} · #{r.place} · +{coins(r.reward.total)}</summary><Receipt r={r.reward}/>
      </details>)}
      {!s.results.some(r=>r.reward)&&<b>Finish an event to see your prize breakdown here.</b>}
    </section>}
  </div>
}
