import { Trophy } from './Trophy.tsx'
import { useEffect,useRef,useState } from 'react'
import { attributes,ironSlots,isIronSet,levels,positions,product,setClub,shopItems,slots,stock,
  type Item,type IronSlot,type SlotId } from '../data/clubs.ts'
import { equipment } from '../data/career.ts'
import { equipped,fitItem,fitted,owned,purse,tune,wallet,type Reward } from '../career/equipment.ts'
import { buy,careerBag,cost,date,ended,gearLock,money,type Finish,type Season } from '../career/season.ts'
import { activeEvent } from '../career/circuit.ts'
import { display } from '../shared/units.ts'
import { ClubPreview } from './ClubPreview.tsx'
import './equipment.css'

type Props={s:Season;edit:(fn:(d:Season)=>void)=>void}
const coins=(n:number)=>n.toLocaleString('en-US')+' coins'
const change=(n:number)=>(n>0?'+':'')+n
const localWin=purse(0,18,1,18).total
const departments=['D','3W','5W','Irons','4H','50','54','60','P'] as const
type Department=typeof departments[number]
const titles:Record<Department,string>={D:'Driver','3W':'3 Wood','5W':'5 Wood',Irons:'Iron sets',
  '4H':'4 Hybrid','50':'50°','54':'54°','60':'60°',P:'Putter'}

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
    <div className="finish-head">{result.place<=3&&!result.cut&&<Trophy {...result}/>}<small>Official result · {date(result.week)}</small>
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
  const [category,choose]=useState<Department>('D')
  const [sample,preview]=useState<IronSlot>('7I')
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
  const irons=category==='Irons'
  const slot:SlotId=category==='Irons'?sample:category==='4H'?'4I':category
  const current=fitted(s,slot)
  const value=(item:Item)=>order==='Overall'?item.overall:order==='Price'?-item.price:item.ratings[order as keyof Item['ratings']]
  const items=shopItems.filter(c=>(irons?isIronSet(c):category==='4H'?c.hybrid:c.slot===slot)&&
    (!affordable||owned(s,c)||c.price<=balance)).sort((a,b)=>value(b)-value(a))
  const selected=items.find(c=>c.sku===id)??items[0]
  const chosen=irons&&selected?setClub(selected,sample):selected
  const inBag=chosen&&equipped(s,chosen),have=chosen&&owned(s,chosen)
  const costLeft=chosen?chosen.price-balance:0
  function setSlot(key:Department){
    choose(key);select('');setNote('');setTab('Pro shop')
  }
  function inspect(c:Item){
    select(c.sku);setNote('')
    if(window.innerWidth<1060)ref.current?.scrollIntoView({block:'start'})
  }
  function compare(c:Item){
    filter(false)
    setSlot(c.hybrid?'4H':isIronSet(c)?'Irons':c.slot as Department)
    if(isIronSet(c))preview(c.slot as IronSlot)
    select(c.sku)
  }
  return <div className="outfit">
    <div className="shop-head">
      <div><small>Tournament balance</small><strong>{coins(balance)}</strong></div>
      <nav>{['Pro shop','My bag','Fitting','Activity'].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>{setTab(k);setNote('')}}>{k}</button>)}</nav>
    </div>
    {tab==='Pro shop'&&<>
      <div className="slot-nav">{departments.map(k=><button key={k} aria-pressed={category===k} onClick={()=>setSlot(k)}>{titles[k]}</button>)}</div>
      <div className="showroom">
        <div className="rack">
          <div className="line"><h3>{irons?'Iron sets':category==='4H'?'Hybrids':slots[slot]}</h3>
            <select aria-label="Sort models" value={order} onChange={e=>{sort(e.target.value);select('');setNote('')}}>{['Overall','Price',...attributes].map(k=><option key={k}>{k}</option>)}</select></div>
          <label><input type="checkbox" checked={affordable} onChange={e=>{filter(e.target.checked);select('');setNote('')}}/> Affordable & owned only</label>
          <div className="rack-list">{items.map(c=><button className="model" key={c.sku} aria-pressed={c===selected} onClick={()=>inspect(c)}>
            <b>{c.overall}</b><span><small>{c.brand} · {levels[c.level]}</small>{c.model}</span>
            <span>{equipped(s,c)?'In bag':owned(s,c)?'Owned':coins(c.price)}</span>
          </button>)}</div>
        </div>
        {chosen?<div className="showcase" ref={ref}>
          <div className="model-art"><div><small>{irons?'4I – PW · 7 clubs':titles[category]} · {levels[chosen.level]}</small>
            <h3>{chosen.brand}</h3><h2>{chosen.model}</h2>
            <b>{chosen.overall} OVR</b></div><ClubPreview club={spec(chosen)} item={chosen}/></div>
          <div className="compare">
            {irons&&<div className="set-inspect">
              <div><b>Full set · 4I through PW</b><small>Preview a club</small></div>
              <div>{ironSlots.map(k=><button key={k} aria-pressed={sample===k} onClick={()=>preview(k)}>{k}</button>)}</div>
              {fitted(s,'4I').hybrid&&<small>Equipping this set moves your hybrid to the locker.</small>}
            </div>}
            <small>Compared with {current.brand} {current.model} · {current.overall} OVR</small>
            {attributes.map(k=>{
              const score=chosen.ratings[k],delta=score-current.ratings[k]
              return <div className="rating" key={k}><span>{k}</span><div><i style={{width:score+'%'}}/><em style={{left:current.ratings[k]+'%'}}/></div>
                <b>{score}</b><strong className={delta<0?'loss':''}>{delta?change(delta):'—'}</strong></div>
            })}
            <div className="line"><b>{slot==='P'?'Full roll':irons?sample+' carry':'Stock carry'}</b><span>{range(current)} → <b>{range(chosen)}</b></span></div>
            <small>{irons?'One price equips all seven clubs.':slot==='P'?'Spin represents roll stability on off-center putts.':slot==='D'?'Higher spin control reduces excess driver backspin.':chosen.hybrid?'Replaces the 4-iron. Re-equip your iron set to switch back.':'Higher spin improves stopping power.'} Ratings are game values.</small>
            <div className="actions">
              <button className="cta" disabled={locked||inBag||!have&&costLeft>0} onClick={()=>{
                edit(d=>fitItem(d,chosen.sku))
                setNote(chosen.model+(irons?' · 7 clubs':'')+' equipped'+(have?'':' · '+coins(chosen.price)+' spent'))
              }}>{locked?'Bag locked':inBag?'In bag':have?irons?'Equip set':'Equip':costLeft>0?coins(costLeft)+' short':(irons?'Buy & equip set · ':'Buy & equip · ')+coins(chosen.price)}</button>
              {chosen.hybrid&&current.hybrid?<button onClick={()=>compare(fitted(s,'5I'))}>View iron set</button>:
                !chosen.hybrid&&!equipped(s,stock(slot))&&<button disabled={locked} onClick={()=>{
                  edit(d=>fitItem(d,stock(slot).sku));setNote(irons?'Standard iron set equipped':'Standard club equipped')
                }}>{irons?'Use stock set':'Use stock'}</button>}
            </div>
            <small role="status">{note}</small>
            {!have&&costLeft>0&&<div className="saving"><progress max={chosen.price} value={balance}/><small>{coins(chosen.price)} · {Math.ceil(costLeft/localWin)} more local 18-hole {costLeft>localWin?'wins':'win'} at full play</small></div>}
          </div>
        </div>:<section><p>No models match your balance.</p><button onClick={()=>filter(false)}>Show all models</button></section>}
      </div>
      <p>Top-five finishes earn coins. A local 18-hole win pays {localWin} for full play or {purse(0,18,1,0).total} for full simulation. Clubs and sets stay in your locker.</p>
    </>}
    {tab==='My bag'&&<section><h3>Playing set · 14 clubs</h3>
      {positions.map(k=>{
        const c=fitted(s,k)
        return <div className="line" key={k}><div><b>{c.hybrid?'4H':k} · {c.brand} {c.model}</b>
          <small>{levels[c.level]} · {c.overall} OVR · {range(c)} {k==='P'?'roll':'carry'}</small></div>
          <button onClick={()=>compare(c)}>Compare</button></div>
      })}</section>}
    {tab==='Fitting'&&<section><h3>Fitting & training · {money(s.cash)}</h3>
      <p>One-time services use your golf budget and unlock by level and starts. The range challenge unlocks the driver fitting early. Their bonuses stay with you when you switch models.</p>
      {equipment.map((item,i)=><div className="line" key={item.name}><div><b>{item.name}</b><small>+{item.boost} {item.effect}</small></div>
        <button disabled={locked||!!gearLock(s,i)||s.gear.includes(i)||s.cash<cost(s.plan)+item.cost} onClick={()=>edit(d=>buy(d,i))}>
          {s.gear.includes(i)?'Applied':gearLock(s,i)||'Buy '+money(item.cost)}</button></div>)}
    </section>}
    {tab==='Activity'&&<section>
      <h3>Lifetime · {coins(earned)} earned · {coins(spent)} spent</h3>
      <p>Coins carry over each season. Ranking points and golf funds are tracked separately.</p>
      {s.locker.purchases.map(p=>{
        const item=product(p.id)!
        return <div className="line" key={p.id}><div>{item.brand} {item.model} · {isIronSet(item)?p.id===item.sku?'Iron set · 4I–PW':item.slot+' · Set unlocked':item.hybrid?'4H':item.slot}<small>{date(p.week)}</small></div><b>−{coins(p.price)}</b></div>
      })}
      {s.results.slice().reverse().map(r=>r.reward&&<details key={r.week}>
        <summary>{date(r.week)} · {r.title} · #{r.place} · +{coins(r.reward.total)}</summary><Receipt r={r.reward}/>
      </details>)}
      {!s.results.some(r=>r.reward)&&<b>Finish an event to see your prize breakdown here.</b>}
    </section>}
  </div>
}
