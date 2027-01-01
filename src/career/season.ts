import { activities,budgets,focus,skills,schools,firstYear,equipment,schedule,limit,
  type Skill,type Plan } from '../data/career.ts'
import { clamp } from '../shared/units.ts'
import type { Golfer } from '../shared/index.ts'
import { createCircuit, evolve, finishWeek, rankings, restriction, waitPosition,findSpec, credits, type Circuit } from './circuit.ts'
import type { Entry } from '../data/fields.ts'
import { advancedBag } from '../gameplay/bag.ts'

export interface Profile {
  first:string; last:string; age:number; town:string; state:string; graduation:number
  hand:'left'|'right'; height:number; skin:number; shirt:number; family:keyof typeof budgets
  handicap:number; strength:Skill; weakness:Skill; potential:number
}
export interface Finish extends Entry {
  week:number; title:string; score:number; place:number; points:number; field:number; played:boolean; tier:number
}
export interface Season {
  tour:Circuit
  profile:Profile; week:number; plan:Plan; ratings:Record<Skill,number>; handicap:number
  confidence:number; fatigue:number; motivation:number; form:number; gpa:number; injury:number
  cash:number; gear:number[]; results:Finish[]; entered:number|null; practice?:number
  schools:{interest:number; contacted:number; offer:number}[]; signed?:number
  history:{week:number; plan:Plan; handicap:number; rating:number; speed:number}[]
  inbox:{week:number; subject:string; body:string; read:boolean}[]
  ledger:{week:number; detail:string; amount:number}[]
}
export const round = (v:number) => Math.round(v*10)/10
export const pct = (v:number) => clamp(v,0,100)
export const age = (s:Season) => s.profile.age + Math.floor(s.week/52)
export const year = (week:number) => firstYear + Math.floor(week/52)
export const date = (w:number) => new Date(Date.UTC(year(w),0,4+((w%52+52)%52)*7))
  .toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const graduation = (s:Season) => (s.profile.graduation-firstYear)*52+22
export const ended = (s:Season) => s.signed !== undefined || s.week >= graduation(s)
export const hours = (p:Plan) => activities.reduce((sum,k)=>sum+p[k],0)
export const cost = (p:Plan) => p['Private lessons']*65+p['Practice rounds']*6
export const points = (s:Season) => s.results.reduce((n,r)=>n+(s.week-r.week<=52?r.points:0),0)
export const average = (s:Season) => s.results.length ? round(s.results.slice(-8).reduce((n,r)=>n+r.score,0)/Math.min(8,s.results.length)) : null
export const event = (s:Season) => schedule(s.week).find(e=>e.id===s.entered)
export const rankTable = rankings
export const skill = (s:Season,k:Skill) => Math.min(100,s.ratings[k]+s.gear.reduce((v,i)=>v+(equipment[i].effect===k?equipment[i].boost:0),0))
export const overall = (s:Season) => skills.reduce((v,k)=>v+skill(s,k),0)/skills.length
export const speed = (s:Season) => round(49+skill(s,'Driving distance')*.5+skill(s,'Fitness')*.09+(age(s)-12)*1.8+(s.profile.height-65)*.35)
export const money = (n:number) => n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})

export function toGolfer(s:Season,base:Golfer):Golfer {
  const p=s.profile
  const rating=(...keys:Skill[])=>clamp(keys.reduce((a,k)=>a+skill(s,k),0)/keys.length+s.form+(s.confidence-60)*.07-s.injury*4,1,100)
  const power=clamp(75+(speed(s)-110)*2.5,1,100)
  return {...base,id:'junior-'+p.first+'-'+p.last,name:p.first+' '+p.last,handedness:p.hand,
    attributes:{
      power,
      accuracy:rating('Driving accuracy','Long irons','Short irons','Consistency'),
      shortGame:rating('Chipping','Bunker play','Wedges'),putting:rating('Putting'),
      composure:rating('Mental toughness','Course management')
    },
    clubs:advancedBag(power)
  }
}

export function message(s:Season,subject:string,body:string) {
  s.inbox.unshift({week:s.week,subject,body,read:false})
}
function spend(s:Season,detail:string,amount:number) {
  s.cash-=amount
  s.ledger.unshift({week:s.week,detail,amount:-amount})
}
export function preset(kind:'Balanced'|'Intensive'|'Recovery'|'Clear',travel=0):Plan {
  const h={Balanced:[2,2,1,2,1,0,1,0,5,2],Intensive:[3,3,2,3,2,0,2,2,5,2],
    Recovery:[0,0,0,1,0,0,0,0,7,8],Clear:Array(10).fill(0)}[kind]
  const plan = Object.fromEntries(activities.map((k,i)=>[k,h[i]??travel])) as Plan
  for(const k of activities) plan[k]-=Math.min(plan[k],Math.max(0,hours(plan)-limit))
  return plan
}
export function start(profile:Profile):Season {
  const base=74-profile.handicap*1.65
  const ratings=Object.fromEntries(skills.map(k=>[k,clamp(base+(profile.strength===k?10:profile.weakness===k?-10:0),1,100)])) as Record<Skill,number>
  const cash=budgets[profile.family]
  const s:Season={tour:createCircuit(),profile:{...profile},week:0,plan:preset('Balanced'),ratings,handicap:profile.handicap,
    confidence:65,fatigue:10,motivation:85,form:0,gpa:3.3,injury:0,cash,gear:[],results:[],entered:null,
    schools:schools.map(()=>({interest:0,contacted:-10,offer:0})),history:[],inbox:[],
    ledger:[{week:0,detail:'Annual budget',amount:cash}]}
  message(s,'Welcome to the junior tour','Choose a tournament, reserve travel time and plan your week. Play four events to establish a recruiting record. Keep up with school and send coaches your results.')
  return s
}

export function buy(s:Season,i:number) {
  const item=equipment[i]
  if(!item || ended(s) || s.gear.includes(i) || s.cash<item.cost+cost(s.plan)) return
  spend(s,item.name,item.cost)
  s.gear.push(i)
}
export function entryError(s:Season,i:number,week=s.week) {
  const t=findSpec(week,i)
  if(!t || ended(s) || week<s.week) return 'Season closed'
  if(s.injury) return 'Recover first'
  if(s.entered!==null && week===s.week || s.tour.pending.some(b=>b.week===week)) return 'Already entered'
  const reason=restriction(s,t)
  if(reason)return reason
  if(s.cash<cost(s.plan)+t.fee) return 'Over budget'
  if(week===s.week && hours(s.plan)-s.plan['Tournament travel']+t.travel>limit) return 'Free up travel hours'
  return ''
}
export function enter(s:Season,i:number,week=s.week) {
  if(entryError(s,i,week)) return
  const t=findSpec(week,i)!
  const wait=waitPosition(s,t)
  spend(s,t.title,t.fee)
  if(week>s.week||wait){
    s.tour.pending.push({week,tier:i,wait})
    message(s,t.title,wait?'Waitlist position '+wait+'. Your fee is refunded if no spot opens.':'Entry confirmed for '+date(week)+'.')
  } else {
    s.plan['Tournament travel']=t.travel
    s.entered=i
  }
}
export function cancelBooking(s:Season,week:number){
  const b=s.tour.pending.find(b=>b.week===week)
  if(!b)return
  spend(s,'Entry refund',-findSpec(week,b.tier)!.fee)
  s.tour.pending=s.tour.pending.filter(x=>x!==b)
}
export function checkIn(s:Season) {
  const b=s.tour.pending.find(b=>b.week===s.week)
  if(!b)return
  const t=findSpec(b.week,b.tier)!
  const openings=Math.floor(noise(s,2000+b.tier)*5)
  if(s.injury||b.wait>openings){
    cancelBooking(s,b.week)
    message(s,t.title,(s.injury?'Injury withdrawal.':'No waitlist spot opened.')+' Entry refunded.')
    return
  }
  s.tour.pending=s.tour.pending.filter(x=>x!==b)
  s.plan['Tournament travel']=t.travel
  s.entered=b.tier
  message(s,t.title,'Your spot is confirmed. Reserve '+t.travel+' hours for travel.')
}
export function withdraw(s:Season) {
  const t=event(s)
  if(!t||s.tour.live||s.tour.practice) return
  spend(s,'Entry refund',-t.fee)
  s.entered=null
  delete s.tour.rehearsed
  s.plan['Tournament travel']=0
}
export function contact(s:Season,i:number) {
  const c=s.schools[i]
  if(ended(s) || !c || c.offer || s.week-c.contacted<4) return
  c.contacted=s.week
  c.interest=Math.min(100,c.interest+5)
  message(s,schools[i].name+' · Coach reply',s.results.length<4
    ? 'Thanks for introducing yourself. Send us a record of at least four events.'
    : 'We received your scores. We review recent rounds, tour points and grades at the end of each week.')
}
export function commit(s:Season,i:number) {
  if(ended(s) || !s.schools[i]?.offer) return
  s.signed=i
  message(s,'Signed with '+schools[i].name,'You earned a '+s.schools[i].offer+'% Division I golf scholarship.')
}
export function eligible(s:Season,i:number) {
  const t=schools[i]
  return s.results.length>=4 && (average(s)??999)<=t.average && s.gpa>=t.gpa && points(s)>=t.points
    && s.results.filter(r=>r.tier>=t.tier).length>=2
}
function recruit(s:Season,played:boolean) {
  schools.forEach((t,i)=>{
    const c=s.schools[i]
    if(c.offer) return
    const ready=eligible(s,i)
    if(played) c.interest=pct(c.interest+(ready?16:(average(s)??999)<=t.average+3?7:2))
    if(ready && c.interest>=60 && graduation(s)-s.week<=104 && graduation(s)-s.week>1){
      c.offer=Math.min(100,20+Math.floor(c.interest/5)+Math.floor((t.average-average(s)!)*3)+Math.floor(points(s)/24))
      message(s,t.name+' · Scholarship offer','Our staff would like to offer you a '+c.offer+'% golf scholarship. You can commit in Recruiting before graduation.')
    }
  })
}

// Repeatable weekly variation keeps a reload from rerolling the field or injury risk.
function noise(s:Season,index:number) {
  const x=Math.sin((s.week+1)*134.57+index*93.71+s.profile.age*55.91)*43287.23
  return x-Math.floor(x)
}
function compete(s:Season) {
  const r=s.results.at(-1)!
  const {score,place,field,title,points:earned,stars}=r
  const before=credits(s.results.slice(0,-1),s.week)
  const after=credits(s.results,s.week)
  if(r.tier===4 && place<=5)message(s,'National qualification','You earned entry into the National Junior Open and Amateur for 52 weeks. Register before the deadline.')
  if(place===1)message(s,'Tournament exemption','Your win gives you entry through level '+(after.exempt+1)+' for 52 weeks.')
  for(const tier of [6,7,8]){
    const invitation=Array.from({length:52},(_,i)=>findSpec(s.week+i+1,tier))
      .find(t=>t&&t.deadline>s.week&&t.week<graduation(s))
    if(invitation && before.stars<invitation.stars && after.stars>=invitation.stars)
      message(s,invitation.org+' · Invitation','You reached '+after.stars+' stars. Register for '+invitation.title+' by '+date(invitation.deadline)+' while your stars are active.')
  }
  const expected=74+(74-overall(s))*.58
  const recent=s.results.slice(-20).map(r=>r.score-72).sort((a,b)=>a-b)
  const best=recent.slice(0,Math.ceil(recent.length*.4))
  const index=best.reduce((a,b)=>a+b,0)/best.length
  s.handicap=round(clamp((index*best.length+s.profile.handicap*Math.max(0,4-recent.length))/(best.length+Math.max(0,4-recent.length)),-10,36))
  s.confidence=pct(s.confidence+clamp((expected-score)*2+(place<=3?6:0),-10,12))
  message(s,title+' · '+r.strokes+' strokes',(r.cut?'Missed cut. ':'')+'Finished '+place+' of '+field+'. Earned '+earned+' points and '+stars+' stars.'+(place===1?' A new trophy is in your cabinet.':''))
}

export function weekError(s:Season) {
  if(ended(s)) return 'Career finished'
  if(s.tour.practice || s.tour.live?.winner===undefined && s.tour.live)return 'Finish the active event'
  if(hours(s.plan)>limit || activities.some(k=>!Number.isInteger(s.plan[k]) || s.plan[k]<0)) return 'Check hours'
  if(cost(s.plan)>s.cash) return 'Over budget'
  if((event(s)?.travel??0)>s.plan['Tournament travel']) return 'Add tournament travel'
  return ''
}

// Stop before a new decision, even when the player skips several training weeks.
export function trainToEvent(s:Season) {
  const offers=s.schools.filter(c=>c.offer).length
  while(!weekError(s) && !schedule(s.week).length && graduation(s)-s.week>1){
    const injury=s.injury
    advance(s)
    if(s.injury>injury || s.schools.filter(c=>c.offer).length!==offers || s.week%52===0)break
  }
}
export function advance(s:Season,finish?:number) {
  if(weekError(s)) return
  checkIn(s)
  const t=event(s), p=s.plan
  finishWeek(s,finish)
  if(cost(p)) spend(s,'Lessons and rounds',cost(p))
  const load=hours(p)-p.Rest-p.Schoolwork-p['Tournament travel']
  const readiness=(1-s.fatigue*.006)*(.6+s.motivation*.005)*(s.injury ? .15 : 1)
  const weakest=skills.slice().sort((a,b)=>s.ratings[a]-s.ratings[b])[0]
  const train=(k:Skill,amount:number)=>{
    const room=Math.max(0,s.profile.potential-s.ratings[k])
    s.ratings[k]=clamp(s.ratings[k]+amount*readiness*Math.pow(room/40,.85),1,100)
  }
  for(const k of activities) for(const attr of focus[k]){
    train(attr,Math.sqrt(p[k])*.23/Math.sqrt(focus[k].length))
  }
  train(weakest,Math.sqrt(p['Private lessons'])*.98)
  if(s.practice!==undefined) train('Course management',.24)
  s.gpa=clamp(s.gpa+clamp((p.Schoolwork-4)*.012,-.05,.06),0,4)
  s.form=clamp(s.form*.65+(noise(s,9)-.5)*5,-6,6)
  if(t) compete(s)
  recruit(s,!!t)
  const effort=load*(1.55-skill(s,'Fitness')*.005)+p['Tournament travel']*.9+(t?7:0)
  s.fatigue=pct(s.fatigue+effort-13-p.Rest*3-(limit-hours(p))*.5)
  s.motivation=pct(s.motivation+Math.min(4,p.Rest)+Math.min(load,4)-4-(s.fatigue>65?7:0)-(load>16?3:0))
  s.confidence=pct(60+(s.confidence-60)*.95+(s.practice!==undefined?2:0))
  if(s.injury) {
    s.injury=Math.max(0,s.injury-(p.Rest>=5?2:1))
    if(!s.injury) message(s,'Back in action','You can enter events again.')
  } else if(s.fatigue>76 && noise(s,15)<(s.fatigue-70)/75) {
    s.injury=3
    message(s,'Overuse injury','Tournament play is paused. Schedule five or more hours of rest to recover faster.')
  }
  if(s.week%52===24 && age(s)<18){
    const gain=Math.min(81-s.profile.height,Math.ceil(noise(s,13)*(age(s)<16?3:1)))
    if(gain>0){
      s.profile.height+=gain
      train('Driving distance',gain*1.7)
      message(s,'Growth spurt','You grew '+gain+' in. Check your new swing speed and carry distances.')
    }
  }
  s.history.push({week:s.week,plan:{...p},handicap:s.handicap,rating:round(overall(s)),speed:speed(s)})
  s.week++
  s.entered=null
  delete s.practice
  p['Tournament travel']=0
  if(s.week%52===0) {
    s.cash=budgets[s.profile.family]
    s.ledger.unshift({week:s.week,detail:'New annual budget',amount:s.cash})
    message(s,'New season','Your golf budget has reset to '+money(s.cash)+'. Tour points count for 52 weeks.')
  }
  const update=evolve(s)
  if(update)message(s,'Class update',update)
  checkIn(s)
  if(s.week===graduation(s)) message(s,'Graduation day','Your junior career is complete. Review your results and trophies.')
}

