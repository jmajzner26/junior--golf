import { bonus,type Archetype } from '../data/playStyles.ts'
import { newLife,normalizeProfile,updateLife,type Life } from './life.ts'
import { fitted,newLocker,tune,type Locker,type Reward } from './equipment.ts'
import type { SlotId } from '../data/clubs.ts'
import { changeField, progress, qualification, reward, type Progress } from './progression.ts'
import type { Stage } from '../data/career.ts'
import { schools } from '../data/colleges.ts'
import { activities,annualBudget,focus,skills,firstYear,equipment,schedule,limit,
  type Skill,type Plan } from '../data/career.ts'
import { clamp, YARD } from '../shared/units.ts'
import type { Golfer, ShotResult } from '../shared/index.ts'
import { createCircuit, evolve, finishWeek, rankings, restriction, waitPosition,findSpec, credits, type Circuit } from './circuit.ts'
import type { Entry } from '../data/fields.ts'
import { evaluateWeek, initialRecruiting, relationship, outreach, sign, type Recruiting, type Relationship } from './recruiting.ts'
import { advancedBag } from '../gameplay/bag.ts'

export interface Profile {
  first:string; last:string; age:number; town:string; state:string; graduation:number
  hand:'left'|'right'; height:number; skin:number; shirt:number
  handicap:number; archetype:Archetype
}
export interface Finish extends Entry {
  reward?:Reward
  xp?:number
  week:number; title:string; score:number; place:number; points:number; field:number; played:boolean; tier:number
}
export interface Season {
  stage?:Stage
  stageStart?:number
  practiceDays?:{version:1;days:Plan[]}
  practiceQueue?:Record<number,{version:1;days:Plan[]}>
  progress?:Progress
  life:Life
  locker:Locker
  tour:Circuit
  profile:Profile; week:number; plan:Plan; ratings:Record<Skill,number>; handicap:number
  confidence:number; fatigue:number; motivation:number; form:number; gpa:number; injury:number
  cash:number; gear:number[]; results:Finish[]; entered:number|null; practice?:number; rangeClubs?:string[]
  schools:Relationship[]; recruiting:Recruiting; signed?:number
  history:{week:number; plan:Plan; handicap:number; rating:number; speed:number}[]
  inbox:{program?:number; week:number; subject:string; body:string; read:boolean}[]
  ledger:{week:number; detail:string; amount:number}[]
}
export const round = (v:number) => Math.round(v*10)/10
export const pct = (v:number) => clamp(v,0,100)
export const age = (s:Season) => s.profile.age + Math.floor(s.week/52)
export const year = (week:number) => firstYear + Math.floor(week/52)
export const date = (w:number) => new Date(Date.UTC(year(w),0,4+((w%52+52)%52)*7))
  .toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const graduation = (s:Season) => (s.profile.graduation-firstYear)*52+22
export const ended = (s:Season) => !s.stage && (s.signed !== undefined || s.week >= graduation(s))
export function nextStage(s:Season){
  if(s.tour.live||s.tour.practice)return
  if(ended(s))withdraw(s)
  if(s.entered!==null)return
  if(!ended(s) && !(s.stage==='College'&&qualification(s).ready))return
  for(const b of s.tour.pending)cancelBooking(s,b.week)
  if(!s.stage)s.week=Math.max(s.week,graduation(s))
  s.stage=s.stage?'PGA Tour':'College'
  s.stageStart=s.week
  delete s.practiceDays
  delete s.practiceQueue
  s.plan=preset('Balanced')
  s.recruiting.hours=0
  delete s.rangeClubs
  delete s.practice
  changeField(s)
  message(s,s.stage+' membership',s.stage==='College'?'Play eight college events and make three cuts to earn your Tour card.':'Your Tour card is active. Enter a four-round tournament.')
}
export const hours = (p:Plan) => activities.reduce((sum,k)=>sum+p[k],0)
export function weeklyTotals(days:Plan[]):Plan {
  const totals=preset('Clear')
  for(const k of activities)totals[k]=days.reduce((n,d)=>n+d[k],0)
  return totals
}
export const cost = (p:Plan) => p['Private lessons']*65+p['Practice rounds']*6
export const points = (s:Season) => s.results.reduce((n,r)=>n+(r.week>=(s.stageStart??0)&&s.week-r.week<=52?r.points:0),0)
export const average = (s:Season) => s.results.length ? round(s.results.slice(-8).reduce((n,r)=>n+r.score,0)/Math.min(8,s.results.length)) : null
export const event = (s:Season) => schedule(s.week,s.stage).find(e=>e.id===s.entered)
export const rankTable = rankings
export const skill = (s:Season,k:Skill) => Math.min(100,s.ratings[k]+s.gear.reduce((v,i)=>v+(equipment[i].effect===k?equipment[i].boost:0),0))
export const overall = (s:Season) => skills.reduce((v,k)=>v+skill(s,k),0)/skills.length
const swingSpeed=(drive:number,fitness:number,years:number,height:number)=>
  round(49+drive*.5+fitness*.09+(Math.min(23,years)-12)*1.8+(height-65)*.35)
export const speed = (s:Season) => swingSpeed(skill(s,'Driving distance'),skill(s,'Fitness'),age(s),s.profile.height)
export const money = (n:number) => n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})

const careerPower=(s:Season)=>clamp(75+(speed(s)-110)*2.5,1,100)
export const careerBag=(s:Season)=>advancedBag(careerPower(s))

export function toGolfer(s:Season,base:Golfer):Golfer {
  const p=s.profile
  const rating=(...keys:Skill[])=>clamp(keys.reduce((a,k)=>a+skill(s,k),0)/keys.length+s.form+(s.confidence-60)*.07-s.injury*4,1,100)
  const power=careerPower(s)
  return {...base,id:'junior-'+p.first+'-'+p.last,name:p.first+' '+p.last,handedness:p.hand,
    appearance:{heightCm:Math.round(p.height*2.54),skin:p.skin,shirt:p.shirt},
    attributes:{
      power,
      accuracy:rating('Driving accuracy','Long irons','Short irons','Consistency'),
      shortGame:rating('Chipping','Bunker play','Wedges'),putting:rating('Putting'),
      composure:rating('Mental toughness','Course management')
    },
    clubs:advancedBag(power).map(c=>tune(c,fitted(s,c.id as SlotId)))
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
function initialRatings(profile:Profile) {
  const base=74-18*1.65,style=normalizeProfile(profile).archetype
  const ratings=Object.fromEntries(skills.map(k=>[k,clamp(base+bonus(style,k),1,100)])) as Record<Skill,number>
  return ratings
}

// Character creation does not need a thousand opponents on every keystroke.
export function previewGolfer(p:Profile) {
  const ratings=initialRatings(p)
  return {overall:skills.reduce((v,k)=>v+ratings[k],0)/skills.length,
    speed:swingSpeed(ratings['Driving distance'],ratings.Fitness,p.age,p.height)}
}

export function start(profile:Profile,seed=1):Season {
  profile=normalizeProfile({...profile,handicap:18})
  const ratings=initialRatings(profile)
  const cash=annualBudget
  const s:Season={life:newLife(seed),locker:newLocker(),tour:createCircuit(),profile:{...profile},week:0,plan:preset('Balanced'),ratings,handicap:profile.handicap,
    confidence:65,fatigue:10,motivation:85,form:0,gpa:3.3,injury:0,cash,gear:[],results:[],entered:null,
    schools:schools.map(relationship),recruiting:initialRecruiting(),history:[],inbox:[],
    ledger:[{week:0,detail:'Annual budget',amount:cash}]}
  message(s,'Welcome to the junior tour','Choose a tournament, reserve travel time and plan your week. Build a résumé and contact programs in Recruiting. Keep up with school and send coaches your results.')
  return s
}

// Award the weekly challenge once, using the actual first contact in world
// space. Aiming far off line won't qualify even with perfect timing.
export function rangeHit(s:Season,r:ShotResult) {
  const p=r.landing
  return !!p && -p.z>=50*YARD && -p.z<=350*YARD && Math.abs(p.x)<=15*YARD &&
    !r.penalty && !s.injury && !ended(s) && !s.tour.live && !s.tour.practice &&
    (s.rangeClubs?.length??0)<3 && !s.rangeClubs?.includes(r.input.clubId)
}
export function practiceShot(s:Season,r:ShotResult) {
  if(!rangeHit(s,r))return
  const clubs = s.rangeClubs ??= []
  clubs.push(r.input.clubId)
  if(clubs.length===3){
    s.confidence=pct(s.confidence+2)
    reward(s,25)
    message(s,'Range challenge complete','You landed three different clubs in the center lane. Confidence +2 and 25 XP. New challenge next week.')
  }
}
export function gearLock(s:Season,i:number){
  const level=[2,12,8,6,4][i]
  if(i===0&&s.rangeClubs?.length===3)return ''
  if(progress(s).level<level)return 'Level '+level
  const starts=[0,12,8,5,2][i]
  return s.results.length<starts?starts+' starts':''
}
export function buy(s:Season,i:number) {
  const item=equipment[i]
  if(!item || gearLock(s,i) || s.tour.live || s.tour.practice || ended(s) || s.gear.includes(i) || s.cash<item.cost+cost(s.plan)) return
  spend(s,item.name,item.cost)
  s.gear.push(i)
}
export function entryError(s:Season,i:number,week=s.week) {
  const t=findSpec(week,i,s.stage)
  if(!t || ended(s) || week<s.week) return 'Season closed'
  if(s.injury) return 'Recover first'
  if(s.entered!==null && week===s.week || s.tour.pending.some(b=>b.week===week)) return 'Already entered'
  const reason=restriction(s,t)
  if(reason)return reason
  if(s.cash<cost(s.plan)+t.fee) return 'Over budget'
  if(week===s.week && hours(s.plan)+s.recruiting.hours-s.plan['Tournament travel']+t.travel>limit) return 'Free up travel hours'
  return ''
}
export function enter(s:Season,i:number,week=s.week) {
  if(entryError(s,i,week)) return
  const t=findSpec(week,i,s.stage)!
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
  spend(s,'Entry refund',-findSpec(week,b.tier,s.stage)!.fee)
  s.tour.pending=s.tour.pending.filter(x=>x!==b)
}
export function checkIn(s:Season) {
  const b=s.tour.pending.find(b=>b.week===s.week)
  if(!b)return
  const t=findSpec(b.week,b.tier,s.stage)!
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
  outreach(s,i,s.schools[i].intro==null?'Introduction':'Send results')
}
export const commit=sign

// Repeatable weekly variation keeps a reload from rerolling the field or injury risk.
function noise(s:Season,index:number) {
  const x=Math.sin((s.week+1)*134.57+index*93.71+s.profile.age*55.91)*43287.23
  return x-Math.floor(x)
}
function compete(s:Season) {
  const r=s.results.at(-1)!
  const {score,place,field,title,points:earned,stars}=r
  const fraction=Math.min(1,(s.tour.last?.played.length??0)/r.holes)
  const xp=Math.round((30+10*r.holes/18+(place===1?60:place<=5?30:r.cut?0:10))*(.2+.8*fraction))
  r.xp=xp
  reward(s,xp)
  message(s,'Tournament development',title+' earned '+xp+' XP. Play more holes yourself for full credit.')
  if(!s.stage){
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
  }
  const expected=74+(74-overall(s))*.58
  const recent=s.results.slice(-20).map(r=>r.score-72).sort((a,b)=>a-b)
  const best=recent.slice(0,Math.ceil(recent.length*.4))
  const index=best.reduce((a,b)=>a+b,0)/best.length
  const measured=round(clamp((index*best.length+s.profile.handicap*Math.max(0,4-recent.length))/(best.length+Math.max(0,4-recent.length)),-10,36))
  s.handicap=round(clamp(measured,s.handicap-1.5,s.handicap+1.5))
  s.confidence=pct(s.confidence+clamp((expected-score)*2+(place<=3?6:0),-10,12))
  message(s,title+' · '+r.strokes+' strokes',(r.cut?'Missed cut. ':'')+'Finished '+place+' of '+field+'. Earned '+earned+' points and '+stars+' stars. Prize payout · '+(r.reward?.total??0)+' coins.'+(place===1?' A new trophy is in your cabinet.':''))
}

export function weekError(s:Season) {
  if(ended(s)) return 'Career finished'
  if(s.tour.practice || s.tour.live?.winner===undefined && s.tour.live)return 'Finish the active event'
  if(hours(s.plan)+s.recruiting.hours>limit || activities.some(k=>!Number.isInteger(s.plan[k]) || s.plan[k]<0)) return 'Check hours'
  if(cost(s.plan)>s.cash) return 'Over budget'
  if((event(s)?.travel??0)>s.plan['Tournament travel']) return 'Add tournament travel'
  return ''
}

// Stop before a new decision, even when the player skips several training weeks.
export function trainToEvent(s:Season) {
  const offers=s.schools.filter(c=>c.award).length
  while(!weekError(s) && !schedule(s.week,s.stage).length && (s.stage||graduation(s)-s.week>1)){
    const injury=s.injury,scheduled=s.practiceQueue?.[s.week+1]
    advance(s)
    if(scheduled || s.life.last?.week===s.week || s.injury>injury || s.schools.filter(c=>c.award).length!==offers || s.week%52===0)break
  }
}
export function advance(s:Season,finish?:number) {
  if(weekError(s)) return
  checkIn(s)
  const t=event(s), p=s.plan
  finishWeek(s,finish)
  if(cost(p)) spend(s,'Lessons and rounds',cost(p))
  const load=hours(p)-p.Rest-p.Schoolwork-p['Tournament travel']
  const oldLevel=progress(s).level
  const trainingXP=s.injury?0:Math.min(15,Math.max(0,load))+(s.practice!==undefined?15:0)
  reward(s,trainingXP)
  const readiness=(1-s.fatigue*.006)*(.6+s.motivation*.005)*(s.injury ? .15 : 1)
  const weakest=skills.slice().sort((a,b)=>s.ratings[a]-s.ratings[b])[0]
  const train=(k:Skill,amount:number)=>{
    const room=Math.max(0,100-s.ratings[k])
    if(bonus(s.profile.archetype,k))amount*=1.15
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
  if(progress(s).level>oldLevel)message(s,'Level '+progress(s).level,'Spend your upgrade points in Practice.')
  const rank=rankings(s).findIndex(r=>r.me)+1
  if(!s.stage)evaluateWeek(s,rank,!!t)
  const effort=load*(1.55-skill(s,'Fitness')*.005)+p['Tournament travel']*.9+(t?7:0)
  s.fatigue=pct(s.fatigue+effort-13-p.Rest*3-(limit-hours(p)-s.recruiting.hours)*.5)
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
  s.recruiting.hours=0
  s.week++
  s.entered=null
  delete s.practice
  delete s.rangeClubs
  p['Tournament travel']=0
  if(s.week%52===0) {
    s.cash=annualBudget
    s.ledger.unshift({week:s.week,detail:'New annual budget',amount:s.cash})
    message(s,'New season','Your golf budget has reset to '+money(s.cash)+'. Tour points count for 52 weeks.')
  }
  const update=!s.stage&&evolve(s)
  if(update)message(s,'Class update',update)
  // A dated change becomes the repeating plan from this week onward.
  // Only check-in can confirm travel, including any waitlist allocation.
  const scheduled=s.practiceQueue?.[s.week]
  if(scheduled?.version===1){
    s.practiceDays=scheduled
    s.plan=weeklyTotals(scheduled.days)
    s.plan['Tournament travel']=0
    delete s.practiceQueue![s.week]
  }
  checkIn(s)
  if(!ended(s))updateLife(s,cost(s.plan))
  if(!s.stage&&s.week===graduation(s)) message(s,'Graduation day','Your junior career is complete. Review your results and trophies.')
}

