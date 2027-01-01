import { random } from '../data/fields.ts'
import { styles } from '../data/playStyles.ts'
import { clamp } from '../shared/units.ts'
import type { Profile,Season } from './season.ts'

export interface Life {
  version:1
  seed:number
  next:number
  recent:string[]
  lotteryWon:boolean
  jobSearch:boolean
  last?:{week:number;title:string;story:string;impact:string}
}
export function newLife(seed:number,week=0):Life{
  return {version:1,seed,next:week+2+Math.floor(random(seed,0)*3),recent:[],lotteryWon:false,jobSearch:false}
}

// Map the player's old specialty once. Saved ratings and cash stay untouched.
export function normalizeProfile(p:Profile):Profile{
  const old=p as Profile & {strength?:string;weakness?:string;family?:string;potential?:number}
  const {strength,weakness,family,potential,...rest}=old
  const style=styles.find(x=>x.name===p.archetype)??styles.find(x=>x.primary===strength||x.secondary===strength)
  return {...rest,archetype:(style??styles[0]).name}
}
export function migrateLife(s:Season,stamp:number){
  s.profile=normalizeProfile(s.profile)
  if(s.recruiting?.college)s.recruiting.college.golfer=normalizeProfile(s.recruiting.college.golfer)
  s.life??=newLife(stamp>>>0,s.week)
  const l=s.life
  if(l.version!==1||!Number.isInteger(l.seed)||!Number.isInteger(l.next)||!Array.isArray(l.recent))
    throw new Error('Invalid career events')
}

type Event={
  title:string;story:string;weight:number
  cash?:number;confidence?:number;motivation?:number;fatigue?:number
}
const layoff:Event={title:'Dad lost his job',weight:5,cash:-600,motivation:-6,
  story:'Dad’s company cut his position. While he looks for work, your family is putting some travel money aside for bills.'}
const newJob:Event={title:'Dad starts a new job',weight:1,cash:450,motivation:8,
  story:'Dad got the call this morning. He starts Monday and wants to help with your next few entry fees.'}
const lottery:Event={title:'A lottery win at home',weight:2,cash:1500,confidence:5,
  story:'Your family won a lottery prize. After a celebratory dinner, they set aside part of the winnings for golf.'}
const events:Event[]=[
  layoff,lottery,
  {title:'The car needs repairs',weight:10,cash:-230,story:'A warning light came on after practice. The repair bill takes a bite out of your travel fund.'},
  {title:'A surprise from your grandparents',weight:9,cash:250,motivation:4,story:'A handwritten note arrives with a check for your next tournament trip.'},
  {title:'Round with a club champion',weight:12,confidence:7,motivation:4,story:'The club champion invites you to join a twilight nine. You match their score on the last three holes.'},
  {title:'A week of early mornings',weight:10,fatigue:9,story:'A change in the family schedule means early starts and long days. A lighter week could help.'},
  {title:'A new practice partner',weight:12,motivation:8,story:'Someone at the range challenges you to a closest-to-the-pin contest. You agree to a rematch next week.'},
  {title:'A quiet weekend away',weight:10,fatigue:-14,motivation:3,story:'A family trip gives you two days away from the range. You come back rested.'},
  {title:'A tough day at the range',weight:10,confidence:-6,story:'A run of mishits shakes your confidence. Your coach suggests going back to a familiar drill.'},
  {title:'A travel grant',weight:8,cash:375,story:'A local golf foundation picks your application for a travel grant. The funds go straight into your golf budget.'},
  {title:'A bag full of soaked gear',weight:6,cash:-120,fatigue:3,story:'A downpour ruins your rain gear. Replacing it costs more than you expected.'},
  {title:'The whole family shows up',weight:9,confidence:6,story:'Your family turns up for the last few holes of practice. You roll in a long putt and hear them cheering.'}
]

// Draw only when advancing the calendar. Opening an inbox or reloading never rolls again.
export function updateLife(s:Season,reserve:number){
  const l=s.life,w=s.week
  if(w<l.next||w%52===0||w%52===51)return
  const pool=events.filter(e=>!l.recent.includes(e.title)&&!(e===lottery&&l.lotteryWon))
  let ticket=random(l.seed,2*w)*pool.reduce((n,e)=>n+e.weight,0)
  const e=l.jobSearch?newJob:pool.find(v=>(ticket-=v.weight)<0)!
  l.jobSearch=e===layoff
  l.lotteryWon ||= e===lottery
  l.recent=[e.title,...l.recent].slice(0,5)
  l.next=w+5+Math.floor(random(l.seed,2*w+1)*6)

  // Protect scheduled sessions and leave room for at least two local entries.
  const cash=Math.max(e.cash??0,-Math.max(0,s.cash-reserve-100))
  const effects:string[]=[]
  if(cash){
    s.cash+=cash
    s.ledger.unshift({week:w,detail:e.title,amount:cash})
    effects.push((cash>0?'+':'−')+'$'+Math.abs(cash).toLocaleString('en-US')+' golf budget')
  }
  for(const k of ['confidence','motivation','fatigue'] as const){
    if(!e[k])continue
    const before=s[k]
    s[k]=clamp(before+e[k],0,100)
    const delta=Math.round((s[k]-before)*10)/10
    if(delta)effects.push((delta>0?'+':'')+delta+' '+k)
  }
  const story=s.profile.first+', '+(e.story.startsWith('Dad')?e.story:e.story[0].toLowerCase()+e.story.slice(1))
  const impact=effects.join(' · ')||'No change to your current balance or ratings.'
  l.last={week:w,title:e.title,story,impact}
  s.inbox.unshift({week:w,subject:'Life off the course · '+e.title,body:story+' '+impact,read:false})
}
