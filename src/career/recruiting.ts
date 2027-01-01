import { specialty } from '../data/playStyles.ts'
import { schools, windows, type Program } from '../data/colleges.ts'
import { activities, firstYear, limit } from '../data/career.ts'
import { random, type Junior } from '../data/fields.ts'
import { formatHandicap } from '../shared/handicap.ts'
import { clamp } from '../shared/units.ts'
import type { Season } from './season.ts'

export type Package={week:number; athletic:number; academic:number; net:number; role:string}
export type Relationship={
  target:boolean; interest:number; contacted:number; offer:number; award?:Package
  intro?:number; lastResult?:number; camp?:number; visit?:number; conversation?:number
  observations:number; impression:number; rivals:number[]; replied?:boolean
}
export type Resume={bio:string; goal:string; week:number}
export interface CollegeEntry {
  programId:number; year:number; signedWeek:number; package:Package
  golfer:Season['profile']; ratings:Season['ratings']; gpa:number; handicap:number
}
export interface Recruiting {
  resume?:Resume; verbal?:number; college?:CollegeEntry; hours:number
  timeline:{week:number; program?:number; title:string; body:string}[]
}
export const initialRecruiting=():Recruiting=>({hours:0,timeline:[]})
export const relationship=():Relationship=>({target:false,interest:0,contacted:-10,offer:0,observations:0,impression:0,rivals:[]})
export const remaining=(s:Season)=>(s.profile.graduation-firstYear)*52+22-s.week
const locked=(s:Season)=>s.signed!==undefined || remaining(s)<=0 || !!s.tour.live || !!s.tour.practice
export const room=(s:Season,i:number)=>Math.max(0,schools[i].needs-s.schools[i].rivals.length)
export function aid(s:Season,i:number){
  if(!room(s,i))return 0
  const c=s.schools[i]
  const reserved=s.recruiting.verbal===i?c.award?.athletic??0:0
  // Recruits can take up to 40 percentage points each from the unreserved pool.
  return Math.max(reserved,schools[i].aidPool-c.rivals.length*40)
}
export const rules=(i:number)=>windows[schools[i].division]
const mean=(a:number[])=>a.reduce((n,x)=>n+x,0)/Math.max(a.length,1)
export function performance(s:Season){
  const recent=s.results.slice(-8)
  const before=s.results.slice(-16,-8)
  const avg=recent.length?mean(recent.map(r=>r.score)):72+s.handicap
  return {avg,trend:before.length?mean(before.map(r=>r.score))-avg:0,
    strength:mean(recent.map(r=>r.tier)),points:s.results.reduce((n,r)=>n+(s.week-r.week<=52?r.points:0),0)}
}
export function opportunity(p:Program,avg:number) {
  const slot=1+p.roster.filter(r=>r.average<avg).length
  return slot<=3?'Top three':slot<=5?'Travel team':slot<=7?'Compete for travel':'Development squad'
}
export function requirements(s:Season,i:number,stats=performance(s)){
  const p=schools[i],r=rules(i)
  const needs:string[]=[]
  if(s.results.length<r.starts)needs.push(r.starts+' starts')
  if(stats.avg>p.average)needs.push('Average ≤ '+p.average)
  if(s.gpa<p.gpa)needs.push(p.gpa.toFixed(2)+' GPA')
  if(stats.points<p.points)needs.push(p.points+' tour points')
  if(p.tier && s.results.filter(v=>v.tier>=p.tier).length<2)needs.push('2 level '+(p.tier+1)+'+ events')
  if(!room(s,i))needs.push('Class full')
  return needs
}
export function evaluate(s:Season,i:number,rank:number,stats=performance(s)){
  const p=schools[i],c=s.schools[i],r=rules(i)
  if(!room(s,i))return 0
  const golf=clamp(24+3*(p.average-stats.avg),0,34)
  const academics=clamp(10+11*(s.gpa-p.gpa),0,15)
  const results=clamp(4*stats.strength,0,12)+clamp(13-rank/60,0,13)+clamp(stats.trend*2,-7,7)
  const year=remaining(s)<=r.offer?9:remaining(s)<=r.contact?4:-6
  const relationship=(c.intro!=null?6:0)+(c.camp!=null?6:0)+(c.visit!=null?6:0)
    +(c.conversation!=null?4:0)+(c.lastResult!=null?5:0)+(s.recruiting.resume?3:0)
  const available=room(s,i)/p.needs
  return Math.round(clamp(golf+academics+year+relationship+c.impression+8*available+
    (s.results.length?results:-12)-p.prestige*.09,0,100))
}
function note(s:Season,i:number|undefined,title:string,body:string,coach=false) {
  const p=i===undefined?undefined:schools[i]
  const text=coach && p?s.profile.first+', '+body+' — Coach '+p.coach:body
  s.recruiting.timeline.unshift({week:s.week,program:i,title,body:text})
  if(coach && p)s.inbox.unshift({week:s.week,program:i,subject:p.name+' · '+title,body:text,read:false})
}
// Older saves embedded the numeric value in the generated résumé footer.
export function timelineText(item:Pick<Recruiting['timeline'][number],'title'|'body'>) {
  if(item.title!=='Introduction')return item.body
  return item.body.replace(/( · GPA \d+\.\d{2} · Handicap )(-?\d+(?:\.\d+)?)(?= · \d+ starts(?: · Recent average [\d.]+)?$)/,
    (_,prefix,value)=>prefix+formatHandicap(Number(value)))
}

export function saveResume(s:Season,bio:string,goal:string){
  if(locked(s)||!goal.trim())return
  s.recruiting.resume={week:s.week,bio:bio.trim().slice(0,360),goal:goal.trim().slice(0,120)}
  note(s,undefined,'Résumé updated',goal.trim().slice(0,120))
}
export function target(s:Season,i:number){
  if(locked(s)||!s.schools[i]||s.recruiting.verbal===i)return
  const c=s.schools[i]
  c.target=!c.target
  note(s,i,c.target?'Added to targets':'Removed from targets',schools[i].name)
}
export const actions=['Introduction','Send results','Coach conversation','Camp','Campus visit'] as const
export type Action=typeof actions[number]
export const fees=(s:Season,i:number,action:Action)=>action==='Camp'?125:action==='Campus visit'?(s.profile.state===schools[i].state?60:225):0
export const duration=(action:Action)=>action==='Camp'?5:action==='Campus visit'?4:0
export function blocked(s:Season,i:number,action:Action){
  const c=s.schools[i],r=rules(i),left=remaining(s)
  if(locked(s))return s.tour.live||s.tour.practice?'Finish event first':'Career closed'
  if(!room(s,i))return 'Class full'
  if(action==='Introduction')return c.intro!=null?'Introduced':''
  if(action==='Send results'){
    if(!s.results.length)return 'Play an event first'
    if(c.lastResult===s.results.at(-1)?.week)return 'Latest result sent'
    if(c.intro==null)return 'Introduce yourself first'
  }
  if(action==='Coach conversation'){
    if(left>r.contact)return 'Opens in '+(left-r.contact)+' weeks'
    if(c.intro==null)return 'Introduce yourself first'
    if(s.week-c.contacted<4)return 'Follow up in '+(4+c.contacted-s.week)+' wk'
  }
  if(action==='Camp' && c.camp!=null)return 'Camp attended'
  if(action==='Campus visit'){
    if(left>r.visit)return 'Opens in '+(left-r.visit)+' weeks'
    if(c.visit!=null)return 'Already visited'
    if(c.interest<35)return '35 interest needed'
  }
  if(duration(action)){
    if(s.recruiting.hours)return 'One trip per week'
    if(s.injury&&action==='Camp')return 'Recover first'
    if(activities.reduce((n,k)=>n+s.plan[k],0)+duration(action)>limit)return 'Free up training hours'
    if(s.cash<fees(s,i,action)+s.plan['Private lessons']*65+s.plan['Practice rounds']*6)return 'Over budget'
  }
  return ''
}
export function outreach(s:Season,i:number,action:Action,body=''){
  if(blocked(s,i,action))return
  const c=s.schools[i],p=schools[i],r=rules(i)
  c.target=true
  const fee=fees(s,i,action)
  if(fee){
    s.recruiting.hours=duration(action)
    s.cash-=fee
    s.ledger.unshift({week:s.week,detail:p.name+' · '+action,amount:-fee})
  }
  const resume=s.recruiting.resume
  const last=s.results.at(-1)
  let text=body.trim().slice(0,400)
  if(action==='Introduction'){
    c.intro=s.week
    text=(text||'I would like to join your '+s.profile.graduation+' class.')+(resume?' Résumé attached · '+resume.goal+' · '+resume.bio+
      ' · GPA '+s.gpa.toFixed(2)+' · Handicap '+formatHandicap(s.handicap)+' · '+s.results.length+' starts'+
      (s.results.length?' · Recent average '+performance(s).avg.toFixed(1):''):'')
  }
  if(action==='Send results'&&last){
    c.lastResult=last.week
    text=last.title+' · '+last.strokes+' strokes over '+last.holes+' holes · #'+last.place+' of '+last.field+'. '+text
  }
  if(action==='Camp'){c.camp=s.week;text='Skills clinic and coach evaluation. Your '+specialty(s.profile.archetype)+' stood out.'}
  if(action==='Campus visit'){c.visit=s.week;text='Met the staff and explored the practice facility. Projected role · '+opportunity(p,performance(s).avg)}
  if(action==='Coach conversation'){
    c.conversation=s.week
    text=text||'What should I work on before our next evaluation?'
  }
  c.contacted=s.week
  c.interest=Math.min(100,c.interest+(fee?7:4))
  note(s,i,action,text)
  if(remaining(s)>r.contact)return
  c.replied=true
  const needs=requirements(s,i)
  const goal=needs.length?'For our next review, aim for '+needs.slice(0,2).join(' and ')+'.':
    'You meet our current benchmarks. I see you in the '+opportunity(p,performance(s).avg).toLowerCase()+' group.'
  const greeting=action==='Send results'&&last?'I saw your '+last.strokes+' at '+last.title+'.':
    action==='Introduction'?'Thanks for writing from '+s.profile.town+'. Your '+specialty(s.profile.archetype)+' caught my eye.':
    action==='Camp'?'Nice work at our clinic.':action==='Campus visit'?'I enjoyed showing you around '+p.city+'.':
    'We have '+room(s,i)+' opening(s) for '+s.profile.graduation+'.'
  note(s,i,'Coach reply',greeting+' '+goal,true)
}
export function observers(s:Season,tier:number){
  return s.schools.flatMap((c,i)=>c.target && room(s,i) && c.intro!=null &&
    remaining(s)<=rules(i).contact && random(i*41+s.week,921)<.16+.035*tier+c.interest/500?[i]:[]).slice(0,3)
}
export function packageFor(s:Season,i:number,legacy?:number):Package {
  const p=schools[i],c=s.schools[i],avg=performance(s).avg
  const athletic=rules(i).athletic?Math.min(100,aid(s,i),legacy??Math.max(5,Math.round(c.interest*.5+(p.average-avg)*4))):0
  const academic=Math.min(100-athletic,Math.max(0,Math.round((s.gpa-p.gpa)*25)))
  return {week:s.week,athletic,academic,net:Math.round(p.tuition*(100-academic-athletic)/100),role:opportunity(p,avg)}
}
export function evaluateWeek(s:Season,rank:number,played:boolean){
  const stats=performance(s),left=remaining(s)
  const watched=played?s.tour.last?.observers??[]:[]
  s.schools.forEach((c,i)=>{
    const r=rules(i),p=schools[i]
    if(!c.target && !c.award)return
    if(watched.includes(i)){
      const result=s.results.at(-1)!
      c.observations++
      const delta=clamp(Math.round(p.average-result.score)+3,-6,9)
      c.impression=clamp(c.impression+delta,-12,15)
      note(s,i,'Tournament observation','I followed you at '+result.title+'. '+(delta>0?'That finish helped your case.':'I want to see more consistency under pressure.')+' Your 18-hole equivalent was '+result.score+'.',true)
    }
    if(c.intro!=null && !c.replied && left<=r.contact){
      c.replied=true
      note(s,i,'Let’s talk','We can now talk about your place in our '+s.profile.graduation+' class. Please send a recent scorecard.',true)
    }
    c.interest=evaluate(s,i,rank,stats)
    if(c.award || c.intro==null || left>r.offer || left<=1 || c.interest<60 || requirements(s,i,stats).length)return
    c.award=packageFor(s,i)
    c.offer=c.award.athletic
    note(s,i,'Roster offer','We would like you on our team. We can cover '+c.award.athletic+'% in athletic aid and '+c.award.academic+'% in academic aid. A verbal commitment reserves your place.',true)
  })
}

// AI players and the human recruit share the same class capacity.
export function placeRecruit(s:Season,p:Junior,points:number){
  if(p.commitment||p.history.length<2)return
  const left=(p.graduation-firstYear)*52+22-s.week
  if(left<0||left>112)return
  for(const name of p.preferences){
    const school=schools.find(a=>a.name===name)
    if(!school||left>windows[school.division].offer)continue
    const i=school.id,c=s.schools[i]
    if(left>12+Math.floor(random(p.id,i)*72) || points<school.points*.45 || p.handicap>school.average-69)continue
    const current=p.graduation===s.profile.graduation
    const spots=current?room(s,i)-Number(s.recruiting.verbal===i):school.needs-s.tour.players.filter(a=>a.graduation===p.graduation&&a.commitment===name).length
    if(spots<=0)continue
    p.commitment=name
    if(!current)return
    c.rivals.push(p.id)
    if(!room(s,i)){c.interest=0;c.offer=0;delete c.award}
    else if(c.award && s.recruiting.verbal!==i && c.award.athletic>aid(s,i)){
      c.award=packageFor(s,i,aid(s,i));c.offer=c.award.athletic
    }
    if(c.target||c.intro!=null)note(s,i,'Roster update',p.first+' '+p.last+' committed today. '+(room(s,i)?room(s,i)+' spot(s) remain.':'Our class is full. We can no longer offer a spot.'),true)
    return
  }
}
export function verbal(s:Season,i:number) {
  const c=s.schools[i]
  if(locked(s)||!c?.award||!room(s,i)||s.recruiting.verbal!==undefined)return
  s.recruiting.verbal=i
  c.target=true
  note(s,i,'Verbal commitment','We have reserved your spot for '+s.profile.graduation+'. Review the signing timeline before making it final.',true)
}
export function release(s:Season){
  const i=s.recruiting.verbal
  if(i===undefined||locked(s))return
  delete s.recruiting.verbal
  const c=s.schools[i]
  if(c.award && c.award.athletic>aid(s,i)){
    c.award=packageFor(s,i,aid(s,i));c.offer=c.award.athletic
  }
  note(s,i,'Reopened recruitment','Your place is no longer reserved.',true)
}
export function sign(s:Season,i:number){
  const a=s.schools[i]?.award
  if(locked(s)||!a||s.recruiting.verbal!==i||remaining(s)>rules(i).signing||!room(s,i)||s.gpa<schools[i].gpa)return
  s.signed=i
  s.recruiting.college={programId:i,year:s.profile.graduation,signedWeek:s.week,package:{...a},
    golfer:{...s.profile},ratings:{...s.ratings},gpa:s.gpa,handicap:s.handicap}
  note(s,i,'Signing day','Welcome to '+schools[i].name+'! Your place in the class of '+s.profile.graduation+' is official.',true)
}

