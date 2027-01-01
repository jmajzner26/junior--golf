import { bagBonus,purse } from './equipment.ts'
import { firstYear, schedule, skills, tours, equipment, type Stage, type EventSpec } from '../data/career.ts'
import { schools } from '../data/colleges.ts'
import { junior as generateJunior, layout, random, region, tournamentTees, weather, type Junior, type Entry } from '../data/fields.ts'
import { clamp } from '../shared/units.ts'
import { observers, placeRecruit } from './recruiting.ts'
import type { Season } from './season.ts'

export const modes=['Every shot','Selected holes','Final round','Important moments','Simulate event'] as const
export type Mode=typeof modes[number]
export interface Card {
  id:number; holes:number[]; total:number; cut:boolean; extra:number[]
}
export interface Live {
  observers?:number[]
  spec:EventSpec; mode:Mode; selected:number[]; field:Card[]; through:number; cutAt?:number
  groups:number[][]; playoff:number[]; playoffHole:number; winner?:number; played:number[]
}
export interface Booking {week:number;tier:number;wait:number}
export interface Circuit {
  players:Junior[]; pending:Booking[]; live?:Live; practice?:Live; last?:Live
  archive:Live[]
  rehearsed?:number; records:Record<string,{id:number;score:number;week:number;title:string}>
  rivals:Record<number,{won:number;lost:number;tied:number}>
}
export const scopes=['National','State','Graduation class','Regional','Amateur world'] as const
export type Scope=typeof scopes[number]
export const playerId=0
export const findSpec=(week:number,id:number,stage?:Stage)=>schedule(week,stage).find(t=>t.id===id)
export const person=(s:Season,id:number)=>id?s.tour.players[id-1]:s.profile
export const nameOf=(s:Season,id:number)=>person(s,id).first+' '+person(s,id).last
// Sample the entire recruiting directory for the inaugural class and new juniors.
function junior(id:number,year:number,fresh=false){
  const player=generateJunior(id,year,fresh)
  const first=Math.floor(random(id,61)*schools.length)
  const second=(first+1+Math.floor(random(id,66)*(schools.length-1)))%schools.length
  player.preferences=[schools[first].name,schools[second].name]
  return player
}
export function createCircuit(year=firstYear):Circuit {
  const players=Array.from({length:1000},(_,i)=>junior(i+1,year))
  // Incoming classes carry prior-season results from their local feeder tours.
  for(const p of players){
    const count=Math.min(6,p.age-10)
    for(let i=0;i<count;i++){
      const strokes=Math.round(74+p.handicap+8*(random(p.id,i)-.5))
      const place=clamp(strokes-67,1,24)
      p.history.push({week:(year-firstYear)*52-7-(count-i-1)*3,tier:0,place,strokes,holes:18,
        points:Math.round(40*((25-place)/24)**2),stars:place<=3?3:place<=12?1:0,cut:false})
    }
  }
  return {players,pending:[],records:{},rivals:{},archive:[]}
}
export function credits(history:Entry[],week:number) {
  let stars=0,points=0,exempt=-1,qualified=false,world=0
  for(let i=history.length-1;i>=0;i--){
    const r=history[i], elapsed=week-r.week
    if(elapsed>104)break
    world+=r.points*(1+.13*r.tier)*(1-elapsed/105)
    if(elapsed>52)continue
    stars+=r.stars
    points+=r.points
    if(r.place===1&&!r.cut)exempt=Math.max(exempt,Math.min(8,r.tier+1))
    if(r.tier===4 && r.place<=5)qualified=true
  }
  return {stars,points,exempt,qualified,world:Math.round(world)}
}
export const personal=(s:Season)=>credits(s.stage?s.results.filter(r=>r.week>=s.stageStart!):s.results,s.week)
export function rankings(s:Season,scope:Scope='National'){
  const ids=[0,...s.tour.players.filter(p=>!p.graduated).map(p=>p.id)]
  return ids.flatMap(id=>{
    const p=person(s,id)
    if(!s.stage && scope!=='Amateur world' && region(p.state)==='International')return []
    if(scope==='State' && p.state!==s.profile.state)return []
    if(scope==='Graduation class' && p.graduation!==s.profile.graduation)return []
    if(scope==='Regional' && region(p.state)!==region(s.profile.state))return []
    const c=id?credits(s.tour.players[id-1].history,s.week):personal(s)
    return [{id,name:nameOf(s,id),me:!id,points:scope==='Amateur world'?c.world:c.points}]
  }).sort((a,b)=>b.points-a.points||a.id-b.id)
}
export function entryRoute(c:ReturnType<typeof credits>,t:EventSpec) {
  if(t.stage)return 'Tour member'
  if(t.id===0||t.id===1||t.id===4)return 'Open registration'
  if(c.exempt>=t.id)return 'Winner exemption'
  if((t.id===5||t.id===7)&&c.qualified)return 'Qualified'
  if(t.id>=6)return c.stars>=t.stars?'Invited':''
  return c.stars>=t.stars?'Star entry':''
}
export function restriction(s:Season,t:EventSpec) {
  if(s.week>t.deadline)return 'Registration closed'
  if(t.stage)return ''
  if(t.week>=(s.profile.graduation-firstYear)*52+22)return 'After graduation'
  if(t.id>=5 && s.profile.age+Math.floor(t.week/52)<13)return 'Ages 13+'
  if(!entryRoute(personal(s),t))return (t.id>=6?'Invite at ':'')+t.stars+' stars'+([5,7].includes(t.id)?' or qualify':'')
  return ''
}
export function waitPosition(s:Season,t:EventSpec){
  if(t.stage || !t.week || t.id<2 || entryRoute(personal(s),t)!=='Star entry' && t.id!==4)return 0
  const demand=random(t.week,t.id+144)
  return demand>.6?1+Math.floor((demand-.6)*9):0
}

export function evolve(s:Season) {
  const w=s.week, y=firstYear+Math.floor(w/52)
  let newcomers=0, graduates=0
  for(const p of s.tour.players){
    if(p.graduated)continue
    if(w%52===0)p.age++
    if(w%4===0){
      for(let k=0;k<skills.length;k++){
        const key=skills[k]
        p.ratings[key]+=Math.max(0,p.potential-p.ratings[key])*(.004+.011*random(w*121+p.id,k))
      }
    }
    if(!p.commitment && p.graduation-y<=2)placeRecruit(s,p,credits(p.history,w).points)
    if(w%52===22 && p.graduation<=y){p.graduated=true;graduates++}
    if(w%52===0 && p.age===13)newcomers++
  }
  if(w%52===0){
    const count=140+Math.floor(random(y,52)*12)
    for(let i=0;i<count;i++)s.tour.players.push(junior(s.tour.players.length+1,y,true))
    return count+' new juniors joined the tour. '+newcomers+' players moved up to age 13.'
  }
  return graduates?graduates+' juniors graduated this week. Their records remain in the archive.':''
}

// Build one exclusive draw per week. Stronger events recruit first.
function draw(s:Season,chosen?:EventSpec) {
  if(s.stage){
    const ids=s.tour.players.filter(p=>!p.graduated).map(p=>p.id)
    return new Map(schedule(s.week,s.stage).map(t=>[t.id,ids.slice(0,t.size-Number(!!chosen))]))
  }
  const available=s.tour.players.filter(p=>!p.graduated).map(p=>({p,c:credits(p.history,s.week)}))
  const taken=new Set<number>()
  const fields=new Map<number,number[]>()
  for(const t of schedule(s.week).reverse()){
    const candidates=available.filter(({p,c})=>!taken.has(p.id)
      && (t.id===8 || region(p.state)!=='International')
      && (t.id!==3 || p.state===s.profile.state)
      && (t.id!==2 || region(p.state)===region(s.profile.state))
      && (t.id<5 || p.age>=13) && entryRoute(c,t))
      .map(({p,c})=>({id:p.id,priority:random(p.id,731*s.week+t.id)*100+
        (t.id>=5?Math.min(80,c.points*.24):0)+(p.personality==='Competitive'?5:0)}))
      .sort((a,b)=>b.priority-a.priority)
    const ids=candidates.slice(0,t.size-Number(t.id===chosen?.id)).map(x=>x.id)
    ids.forEach(id=>taken.add(id))
    fields.set(t.id,ids)
  }
  return fields
}
function pair(ids:number[]) {
  const groups:number[][]=[]
  for(let i=0;i<ids.length;){
    const size=ids.length-i===4?2:3
    groups.push(ids.slice(i,i+size))
    i+=size
  }
  return groups
}
export function teeTime(i:number){
  const minutes=420+i*10
  return Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0')
}
export function board(live:Live) {
  return live.field.slice().sort((a,b)=>Number(a.cut)-Number(b.cut)||a.total-b.total||
    Number(b.id===live.winner)-Number(a.id===live.winner)||a.id-b.id)
}
export function relative(card:Card,t:EventSpec){
  return card.holes.reduce((score,h,i)=>score+h-layout(t,i).par,0)
}
export function position(live:Live,c:Card){
  if(c.id===live.winner)return 1
  return 1+live.field.filter(x=>Number(x.cut)<Number(c.cut) || (x.cut===c.cut &&
    (x.total<c.total || (x.total===c.total && x.id===live.winner)))).length
}
function makeLive(spec:EventSpec,ids:number[],mode:Mode,selected:number[]):Live {
  const field=ids.map(id=>({id,total:0,holes:[],extra:[],cut:false}))
  return {spec,mode,selected,field,through:0,groups:pair(ids),playoff:[],playoffHole:0,played:[]}
}
export function startEvent(s:Season,mode:Mode,selected:number[]=[],practice=false) {
  const t=findSpec(s.week,s.entered??-1,s.stage)
  if(!t||s.tour.live||s.tour.practice||s.tour.rehearsed===s.week&&practice)return
  if(mode==='Selected holes'&&!selected.some(x=>x>=1&&x<=t.holes))return
  const spec=tournamentTees(t,s.profile.age)
  if(practice) {
    s.tour.practice=makeLive({...spec,holes:Math.min(t.holes,18)},[0],mode,selected)
    return
  }
  const ids=draw(s,t).get(t.id)!
  ids.splice(Math.floor(random(s.week,t.id)*ids.length),0,0)
  s.tour.live=makeLive(spec,ids,mode,selected)
  s.tour.live.observers=s.stage?[]:observers(s,t.id)
}
export const activeEvent=(s:Season)=>s.tour.practice??s.tour.live
export const nextIndex=(l:Live)=>l.through+l.playoffHole
export const isOver=(l:Live)=>l.winner!==undefined
export function pressure(l:Live,scouted=true){
  return l.playoff.length?1:clamp(.15+(scouted?(l.observers?.length??0)*.12:0)+l.spec.id*.055+((l.through+1)%18>=16||l.through%18===17?.23:0),0,1)
}
export function manual(l:Live) {
  const me=l.field.find(c=>!c.id)
  if(!me||me.cut||isOver(l)||l.mode==='Simulate event')return false
  if(l.playoff.length)return l.playoff.includes(0)
  if(l.mode==='Every shot')return true
  if(l.mode==='Selected holes')return l.selected.includes(l.through+1)
  if(l.mode==='Final round')return l.through>=l.spec.holes-18
  const left=l.spec.holes-l.through
  return left===1 || (left<=4 && me.total<=board(l)[0].total+4)
    || (l.spec.holes>=36 && l.through===cutHole(l.spec)-1)
    || l.through%18===8
}
function cutHole(t:EventSpec){return t.holes>=54?36:18}
function simulate(s:Season,l:Live,id:number,h:ReturnType<typeof layout>,w:ReturnType<typeof weather>,stress:number) {
  const ai=id?s.tour.players[id-1]:undefined
  const stats=ai?.ratings??s.ratings
  const ability=(k:typeof skills[number])=>ai?stats[k]:Math.min(100,stats[k]+bagBonus(s,k)+s.gear.reduce((n,i)=>n+(equipment[i].effect===k?equipment[i].boost:0),0))
  const drive=h.par===3?ability('Long irons'):(ability('Driving distance')+ability('Driving accuracy'))/2
  const approach=ability(h.long?'Long irons':h.par===5?'Wedges':'Short irons')
  const recovery=ability(h.water?'Course management':h.number%2?'Bunker play':'Chipping')
  const talent=drive*.24+approach*.25+recovery*.14+ability('Putting')*.24+ability('Consistency')*.13
  const confidence=ai?.confidence??s.confidence
  const load=ai?0:s.fatigue*.002-s.form*.019-(s.tour.rehearsed===s.week?.06:0)
  const nerves=(80-ability('Mental toughness'))/135+(ai?.personality==='Composed'?-.05:0)
  const mean=(75-talent)*.031+(60-confidence)*.003+load+nerves*stress+h.difficulty+
    w.wind.z*.022+Math.abs(w.wind.x)*.017+(w.rain??0)*.19+(l.through/72)*(80-ability('Fitness'))*.003
  const key=l.spec.week*11001+l.spec.id*991+nextIndex(l)
  const z=(random(key,id*4)+random(key,id*4+1)+random(key,id*4+2)-1.5)*2
  return clamp(h.par+Math.round(mean+z*(1.08-.0048*ability('Consistency'))),1,h.par+5)
}
export function step(s:Season,l:Live,shots?:number){
  if(isOver(l))return
  const t=l.spec,i=nextIndex(l),h=layout(t,i),w=weather(t,i),stress=pressure(l)
  const extra=l.playoff.length>0
  for(const c of l.field){
    if(c.cut||extra&&!l.playoff.includes(c.id))continue
    const n=!c.id&&shots!==undefined?shots:simulate(s,l,c.id,h,w,!c.id?stress:pressure(l,false))
    if(extra)c.extra.push(n)
    else {c.holes.push(n);c.total+=n}
  }
  if(shots!==undefined)l.played.push(i)
  if(extra){
    l.playoffHole++
    const tied=l.field.filter(c=>l.playoff.includes(c.id))
    const low=Math.min(...tied.map(c=>c.extra.at(-1)!))
    l.playoff=tied.filter(c=>c.extra.at(-1)===low).map(c=>c.id)
    if(l.playoff.length===1)l.winner=l.playoff[0]
    return
  }
  l.through++
  if(l.through===t.holes){
    const low=Math.min(...l.field.filter(c=>!c.cut).map(c=>c.total))
    const tied=l.field.filter(c=>!c.cut&&c.total===low).map(c=>c.id)
    if(tied.length===1)l.winner=tied[0]
    else {l.playoff=tied;l.groups=pair(tied)}
  } else if(l.through%18===0){
    const sorted=board(l)
    if(l.through===cutHole(t)){
      l.cutAt=sorted[Math.ceil(sorted.length/2)-1].total
      for(const c of sorted)c.cut=c.total>l.cutAt
    }
    l.groups=pair(sorted.filter(c=>!c.cut).reverse().map(c=>c.id))
  }
}
export function skip(s:Season,l:Live,all=false) {
  while(!isOver(l) && (all||!manual(l)))step(s,l)
}
function prize(l:Live,c:Card):Entry {
  const t=l.spec,place=position(l,c)
  const quality=1-(place-1)/l.field.length
  const stars=c.cut?0:place===1?4+t.id:place<=3?3:quality>=.75?2:quality>=.5?1:0
  return {week:t.week,tier:t.id,place,holes:c.holes.length,strokes:c.total,cut:c.cut,stars,
    points:c.cut?0:Math.max(1,Math.round(t.points*quality**2))}
}
function publish(s:Season,l:Live,primary=true) {
  const t=l.spec
  const me=l.field.find(c=>!c.id)
  for(const c of l.field){
    const r=prize(l,c)
    if(c.id){
      const ai=s.tour.players[c.id-1]
      ai.history.push(r)
      ai.confidence=clamp(ai.confidence*.88+7+(r.cut?-6:r.place<=5?8:1),15,95)
      ai.handicap=Math.round((ai.handicap*.76+(r.strokes*18/r.holes-72)*.24)*10)/10
      if(me){
        const h=s.tour.rivals[c.id]??={won:0,lost:0,tied:0}
        const delta=position(l,me)-r.place
        h[delta<0?'won':delta>0?'lost':'tied']++
      }
    }
    if(primary && !r.cut && r.place===1){
      const key=t.title+t.holes
      if(!s.tour.records[key] || s.tour.records[key].score>r.strokes)
        s.tour.records[key]={id:c.id,score:r.strokes,week:t.week,title:t.title+' · '+t.holes+'H'}
    }
  }
  if(me){
    const r=prize(l,me)
    const reward=purse(t.id,t.holes,r.place,l.played.filter(i=>i<t.holes).length,r.cut)
    s.results.push({...r,reward,score:Math.round(r.strokes*18/r.holes*10)/10,title:t.title,field:l.field.length,played:!!l.played.length})
    s.tour.archive.push(l)
    s.tour.last=l
  }
}

// Publish each golfer once per competition week, including events the user skips.
export function finishWeek(s:Season,finish?:number) {
  const events=schedule(s.week,s.stage)
  if(!events.length)return
  if(s.entered!==null&&!s.tour.live)startEvent(s,'Simulate event')
  const live=s.tour.live
  const fields=draw(s,live?.spec)
  const played=new Set<number>()
  for(const t of events){
    const ids=fields.get(t.id)!
    if(!ids.length && live?.spec.id!==t.id)continue
    const l=t.id===live?.spec.id?live:makeLive(t,ids,'Simulate event',[])
    if(finish!==undefined&&l===live&&l.through===0){
      while(l.through<t.holes-1)step(s,l)
      step(s,l,finish)
    }
    skip(s,l,true)
    publish(s,l)
    for(const c of l.field)played.add(c.id)
  }
  // Satellite flights give players outside the featured draw competitive starts.
  const rest=s.stage?[]:s.tour.players.filter(p=>!p.graduated&&!played.has(p.id)&&random(p.id,s.week+128)<.43)
  for(let i=0;i<rest.length;i+=24){
    const ids=rest.slice(i,i+24).map(p=>p.id)
    if(ids.length<4)break
    const l=makeLive(events[0],ids,'Simulate event',[])
    skip(s,l,true)
    publish(s,l,false)
  }
  delete s.tour.live
  delete s.tour.practice
}
export function historyLabel(e:Entry) {
  return findSpec(e.week,e.tier)?.title??tours[e.tier].name
}

