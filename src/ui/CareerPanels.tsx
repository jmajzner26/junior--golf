import {useState,type ReactNode} from 'react'
import {annualBudget} from '../data/career.ts'
import {product} from '../data/clubs.ts'
import {wallet} from '../career/equipment.ts'
import {average,cost,date,hours,money,year,type Season} from '../career/season.ts'
import {formatHandicap} from '../shared/handicap.ts'
import {TourStats} from './Tour.tsx'

export function Pages({label,pages,initial=0}:{label:string;pages:[string,ReactNode][];initial?:number}){
  const [selected,select]=useState(initial)
  return <>
    <nav className="subnav" aria-label={label}>{pages.map(([name],i)=>
      <button key={name} aria-pressed={i===selected} onClick={()=>select(i)}>{name}</button>)}</nav>
    <div className="career-page" key={selected}>{pages[selected][1]}</div>
  </>
}

function Ribbon({items}:{items:[string,ReactNode][]}){
  return <div className="career-ribbon">{items.map(([key,value])=>
    <div key={key}><small>{key}</small><strong>{value}</strong></div>)}</div>
}

export function Finances({s,practice,shop}:{s:Season;practice:()=>void;shop:()=>void}){
  const coins=wallet(s),due=cost(s.plan)
  const entries=[...s.results.filter(r=>r.reward?.total).map(r=>({week:r.week,detail:r.title,amount:r.reward!.total})),
    ...s.locker.purchases.map(p=>{
      const item=product(p.id)
      return {week:p.week,detail:item?item.brand+' '+item.model:p.id,amount:-p.price}
    })].sort((a,b)=>b.week-a.week)
  function ledger(rows:Season['ledger'],cash:boolean){
    return <div className="ledger">
      <h3>{cash?'Budget history':'Coin history'}</h3>
      {!rows.length&&<p>Finish in the top five to earn your first coins.</p>}
      {rows.map((r,i)=><div className="line" key={i}><div>{r.detail}<small>{date(r.week)}</small></div>
        <b data-negative={r.amount<0}>{r.amount>0?'+':''}{cash?money(r.amount):r.amount.toLocaleString()+' coins'}</b></div>)}
    </div>
  }
  return <>
    <Ribbon items={[[year(s.week)+' budget left',money(s.cash)],['Planned this week',money(due)],['After practice',money(s.cash-due)],['Shop coins',coins.balance.toLocaleString()]]}/>
    <Pages label="Accounts" pages={[
      ['Golf budget',<div className="panel-pair"><div>
        <h3>This week’s costs</h3>
        <p>Your {money(annualBudget)} golf budget resets each January. Registration fees have already been deducted.</p>
        <div className="line">Available now<b>{money(s.cash)}</b></div>
        <div className="line">Lessons · {s.plan['Private lessons']} h × $65<b>{money(65*s.plan['Private lessons'])}</b></div>
        <div className="line">Practice rounds · {s.plan['Practice rounds']} h × $6<b>{money(6*s.plan['Practice rounds'])}</b></div>
        <div className="line">After this week’s plan<b data-negative={due>s.cash}>{money(s.cash-due)}</b></div>
        <button className="cta" onClick={practice}>{due>s.cash?'Reduce practice costs':'Edit weekly plan'} →</button>
      </div>{ledger(s.ledger,true)}</div>],
      ['Tournament coins',<div className="panel-pair"><div><h3>Equipment fund</h3>
        <p>Top-five finishes pay coins. Spend them on equipment in the pro shop.</p>
        <div className="line">Earned<b>{coins.earned}</b></div>
        <div className="line">Spent<b>{coins.spent}</b></div>
        <div className="line">Available<b>{coins.balance} coins</b></div>
        <button onClick={shop} className="cta">Visit pro shop →</button></div>{ledger(entries,false)}</div>]
    ]}/>
  </>
}

function Trend({s}:{s:Season}){
  const last=s.results.slice(-8),low=Math.min(...last.map(r=>r.score)),high=Math.max(...last.map(r=>r.score))
  return <div className="trend"><h3>Scoring trend</h3>
    <p>Your last eight starts, adjusted to 18 holes. Lower scores are better.</p>
    {!last.length?<b>Finish a tournament to begin your chart.</b>:<div className="trend-bars">
      {last.map(r=><div key={r.week} title={r.title+' · '+r.score}>
        <b>{r.score}</b><i style={{height:36+64*(r.score-low)/Math.max(1,high-low)}} data-best={r.score===low}/>
        <small>{date(r.week).split(',')[0]}</small></div>)}
    </div>}
  </div>
}
export function Statistics({s,skills,history,log,condition}:{s:Season;skills:ReactNode;history:ReactNode;log:ReactNode;condition:ReactNode}){
  const results=s.results, best=results.length?Math.min(...results.map(r=>r.score)):null
  const count=results.filter(r=>r.place===1).length
  return <>
    <Ribbon items={[['Handicap',formatHandicap(s.handicap)],['Last 8 average',average(s)??'—'],['Best per 18',best??'—'],['Wins',count+' / '+results.length]]}/>
    <Pages label="Statistics" pages={[
      ['Overview',<div className="panel-pair"><div><Trend s={s}/><TourStats s={s}/></div>
        <div>{condition}<div className="line">Starting handicap<b>{formatHandicap(s.profile.handicap)}</b></div>
        <div className="line">Hours scheduled to date<b>{s.history.reduce((n,h)=>n+hours(h.plan),0)} h</b></div></div></div>],
      ['Tournament results',history],['Skills',skills],['Training history',log]
    ]}/>
  </>
}
