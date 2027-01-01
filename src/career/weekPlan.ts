import {activities,limit,type Activity,type Plan} from '../data/career.ts'
import {ended,event,graduation,hours,preset,weeklyTotals,year,type Season} from './season.ts'
import {activeEvent} from './circuit.ts'

// Mirror the game's January 4 season anchor, including its annual reset.
export const dayAt=(week:number,day=0)=>new Date(Date.UTC(year(week),0,4+week%52*7+day))
export const shortDay=(date:Date)=>date.toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})
export const dayLabel=(date:Date)=>date.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'})

// The engine owns weekly totals. Distribute older plans in short sessions,
// and reconcile travel automatically when entries are confirmed or withdrawn.
export function weekPlan(s:Season){
  const saved=s.practiceDays?.version===1?s.practiceDays.days:undefined
  const days=Array.from({length:7},(_,i)=>({...preset('Clear'),...saved?.[i]}))
  for(const k of activities){
    if(days.every(d=>Number.isInteger(d[k])&&d[k]>=0)&&days.reduce((n,d)=>n+d[k],0)===s.plan[k])continue
    for(const d of days)d[k]=0
    if(k==='Tournament travel'){days[6][k]=s.plan[k];continue}
    let remaining=Math.min(limit,Math.max(0,s.plan[k]))
    while(remaining>0){
      const day=days.reduce((a,b)=>hours(a)<=hours(b)?a:b)
      const n=Math.min(remaining,k==='Schoolwork'?1:2)
      day[k]+=n
      remaining-=n
    }
  }
  return days
}

export function changeDay(s:Season,day:number,k:Activity,delta:1|-1){
  if(ended(s)||activeEvent(s)||!Number.isInteger(day)||day<0||day>6)return
  const days=weekPlan(s)
  if(delta>0&&hours(s.plan)+s.recruiting.hours>=limit)return
  if(delta<0&&(!days[day][k]||(k==='Tournament travel'&&s.plan[k]<=(event(s)?.travel??0))))return
  days[day][k]+=delta
  s.plan[k]+=delta
  s.practiceDays={version:1,days}
}
export function applyPlan(s:Season,kind:Parameters<typeof preset>[0]){
  const plan:Plan=preset(kind,event(s)?.travel??0)
  if(ended(s)||activeEvent(s)||hours(plan)+s.recruiting.hours>limit)return
  s.plan=plan
  delete s.practiceDays
}

/** Project only scheduling fields. Future plans never advance the live career. */
export function previewWeek(s:Season,week:number):Season {
  if(week<=s.week)return s
  const latest=Math.max(-1,...Object.keys(s.practiceQueue??{}).map(Number).filter(w=>w>s.week&&w<=week))
  const saved=s.practiceQueue?.[latest]
  const plan=saved?weeklyTotals(saved.days):{...s.plan}
  const entered=s.tour.pending.find(b=>b.week===week&&!b.wait)?.tier??null
  const projected={...s,week,plan,entered,practiceDays:saved??s.practiceDays,recruiting:{...s.recruiting,hours:0}}
  plan['Tournament travel']=event(projected)?.travel??0
  return projected
}

export function scheduleChange(s:Season,week:number,change:(draft:Season)=>void){
  if(ended(s)||activeEvent(s)||week<=s.week||week>s.week+51||!Number.isInteger(week)||(!s.stage&&week>=graduation(s)))return
  const projected=previewWeek(s,week)
  change(projected)
  s.practiceQueue??={}
  s.practiceQueue[week]={version:1,days:weekPlan(projected)}
}
