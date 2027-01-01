import { firstYear, schools, skills, states, type EventSpec, type Skill } from './career.ts'
import type { Course, Weather } from '../shared/index.ts'
import { clamp, distance, YARD } from '../shared/units.ts'
import { routing,clubs,host,tiers } from '../gameplay/venues.ts'
import { playable, TourTerrain } from '../gameplay/courseTerrain.ts'

export function random(seed:number, key:number) {
  let n = Math.imul(seed+1,0x9e3779b1)^Math.imul(key+537,0x85ebca6b)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
const first='Avery Jordan Eli Mateo Logan Jay Rory Ezra Alex Jamie Taylor Simone Zara Emery Drew Harper Jess Jae Sofia Remy Ellis Aria Felix Theo Kai Sasha Nora Max Cameron Morgan Carter Jesse Parker Sage Casey Addison Sloane Jasper June Hugo Devon Micah Ryan Vivian Caleb Amari Quinn Maya Miles Blake Emeryn Finn Remi Andres Shiloh Carmen Noel Chris Henry Cole Peyton Sydney Robin Devin'.split(' ')
const last='Park Novak Bennett Rivera Chen Rao Walsh Anders Kim Brooks Woods Tran Cruz Green Miller Young Morris Patel Foster Wright Morgan Bell Martin James Ford Ross Wu Garcia Lee Ortiz Wilson Ng Silva Shaw Evans Hughes Gomez Reed Lane Cooper Jones Collins Grant Scott Ahmed Khan Taylor King Li Brooksby Santos Williams Cole Lewis Reyes Hardy Powell Moore Cruzado Bailey Nelson Perry Fisher Ryan Adams'.split(' ')
const towns='Birmingham|Juneau|Mesa|Little Rock|Irvine|Denver|Stamford|Dover|Washington|Naples|Athens|Honolulu|Boise|Evanston|Carmel|Ames|Wichita|Lexington|Baton Rouge|Portland|Annapolis|Newton|Ann Arbor|Duluth|Jackson|Columbia|Bozeman|Omaha|Reno|Concord|Paramus|Santa Fe|Rye|Cary|Fargo|Dublin|Tulsa|Bend|Erie|Newport|Greenville|Pierre|Franklin|Plano|Provo|Burlington|Richmond|Tacoma|Charleston|Madison|Casper'.split('|')
const overseas=['Toronto, Canada','Dublin, Ireland','Osaka, Japan','Seoul, Korea','Perth, Australia','Madrid, Spain','Monterrey, Mexico','London, England']
const styles=['Power hitter','Fairway finder','Iron specialist','Short-game artist','Closer']
const personalities=['Analytical','Fearless','Composed','Competitive','Methodical']
export function region(state:string) {
  if('CT ME MA NH RI VT NJ NY PA'.split(' ').includes(state))return 'Northeast'
  if('IL IN IA KS MI MN MO NE ND OH SD WI'.split(' ').includes(state))return 'Midwest'
  if('AK AZ CA CO HI ID MT NV NM OR UT WA WY'.split(' ').includes(state))return 'West'
  return states.includes(state)?'South':'International'
}
export interface Entry {
  week:number; tier:number; place:number; strokes:number; holes:number; points:number; stars:number; cut:boolean
}
export interface Junior {
  id:number; first:string; last:string; town:string; state:string; age:number; graduation:number
  ratings:Record<Skill,number>; potential:number; handicap:number; style:string; personality:string
  preferences:string[]; confidence:number; history:Entry[]; commitment?:string; graduated?:boolean
}
export function junior(id:number,year=firstYear,fresh=false):Junior {
  const pick=(key:number,n:number)=>Math.floor(random(id,key)*n)
  const name=(id*953+719)%(first.length*last.length)
  const stateIndex=(id*31)%states.length
  const foreign=id%8===0
  const [town,state]=foreign?overseas[pick(7,overseas.length)].split(', '):[towns[stateIndex],states[stateIndex]]
  const age=fresh?12:12+id%7
  const style=pick(9,styles.length), potential=78+pick(20,23)
  const base=Math.min(potential-3,36+age*2-24+pick(33,36))
  const ratings=Object.fromEntries(skills.map((k,i)=>[k,clamp(base+pick(40+i,15)-7+
    ([[0,11],[1,9],[2,3],[4,5,6],[7,8]][style].includes(i)?8:0),1,potential)])) as Record<Skill,number>
  const pref=pick(61,schools.length)
  return {id,first:first[name%first.length],last:last[Math.floor(name/first.length)],town,state,age,
    graduation:year+18-age,ratings,potential,handicap:Math.round((74-base)*5.7)/10,
    style:styles[style],personality:personalities[pick(60,5)],confidence:50+pick(62,36),
    preferences:[schools[pref].name,schools[(pref+1+pick(66,3))%schools.length].name],history:[]}
}

const courseSlots=Array.from({length:48},(_,week)=>tiers(week).map(id=>({week,id}))).flat()
export function courseHost(t:EventSpec) {
  if(t.venue)return {...clubs[t.venue.course],name:t.venue.name,city:t.venue.city}
  return t.stage?host({week:t.routingWeek,id:1}):host(t)
}
// Opening-round distances. Limit forced carries before distributing the
// remaining yards proportionally across the par 4s and 5s on each side.
const juniorTees=[
  {yards:5500,short:95,long:115},
  {yards:5600,short:100,long:125},
  {yards:6000,short:105,long:136},
  {yards:6200,short:110,long:148},
  {yards:6500,short:115,long:175},
  {yards:6700,short:120,long:195},
  {yards:7000,short:125,long:210}
]
export function tournamentTees(t:EventSpec,startingAge:number):EventSpec {
  if(t.stage)return t
  const teeAge=startingAge+Math.floor(t.week/52)
  const tees=juniorTees[clamp(teeAge,12,18)-12]
  // Save the actual yardages with the draw so later tuning cannot change
  // an active tournament or an archived scorecard.
  const teeYards:number[]=[]
  for(const start of [0,9]){
    const nine=Array.from({length:9},(_,i)=>routing(t,start+i))
    // Narrow the spread for younger players so one long par 4 doesn't
    // require two woods, even when the rest of the nine is short.
    const spread=clamp(.45+(teeAge-13)*.11,.45,1)
    const weights=nine.map(h=>h.par===3?0:h.yards*spread+(h.par===4?365:515)*(1-spread))
    let remaining=tees.yards/2,weight=weights.reduce((a,b)=>a+b,0)
    for(const [i,h] of nine.entries()){
      if(h.par===3){
        const yards=Math.round(tees.short+(tees.long-tees.short)*clamp((h.yards-96)/110,0,1))
        teeYards[start+i]=yards
        remaining-=yards
      }
    }
    for(const [i,h] of nine.entries()){
      if(h.par===3)continue
      const yards=Math.round(remaining*weights[i]/weight)
      teeYards[start+i]=yards
      remaining-=yards
      weight-=weights[i]
    }
  }
  return {...t,teeAge,teeYards}
}

// Original age-only draws predate saved hole yardages.
const legacyTees=[
  {scale:.66,short:80,long:115},
  {scale:.71,short:84,long:124},
  {scale:.76,short:88,long:136},
  {scale:.82,short:91,long:148},
  {scale:.92},{scale:.96}
]
function juniorLayout(t:EventSpec,index:number) {
  const h=routing(t,index)
  const base=routing(t,index%18)
  let target=t.teeYards?.[index%18]
  if(target===undefined){
    const tees=t.teeAge===undefined?undefined:legacyTees[t.teeAge-12]
    if(!tees)return h
    target=Math.round(base.par===3 && tees.short!==undefined
      ? tees.short+(tees.long-tees.short)*clamp((base.yards-96)/110,0,1)
      : base.yards*tees.scale)
  }
  const scale=target/base.yards
  // Keep the daily cup positions. Move the tee partway with the cup so
  // a day of forward pins doesn't shorten the course by a full club per side.
  const run=base.run*scale
  const pin={x:base.pin.x*scale+(h.pin.x-base.pin.x),z:-run+(h.pin.z-base.pin.z)}
  const tee=t.teeYards?{...h.tee,z:(h.pin.z-base.pin.z)/2}:h.tee
  const yards=Math.round(distance(tee,pin)/YARD)
  // Rate each hole against the flight's playing length. The simulation's
  // existing long-iron threshold and difficulty curve use a 6,400-yard card.
  const rated=t.teeYards?yards*6400/t.teeYards.reduce((a,b)=>a+b,0):yards
  return {...h,run,pin,tee,yards,bend:h.bend*scale,rise:h.rise*scale,
    long:rated>385,difficulty:base.difficulty+(rated-base.yards)/300}
}
export function layout(t:EventSpec,index:number) {
  if(!t.stage)return juniorLayout(t,index)
  const club=courseHost(t)
  const h=routing(t.venue?courseSlots[club.id]:{week:t.routingWeek,id:1},index)
  return {...h,club}
}
export function courseTotals(t:EventSpec,round=0) {
  let par=0,yards=0
  for(let i=0;i<Math.min(t.holes,18);i++){
    const h=layout(t,round*18+i)
    par+=h.par
    yards+=h.yards
  }
  return {par,yards}
}
export function weather(t:EventSpec,index:number):Weather {
  const seed=t.week*23+t.id, n=Math.floor(index/3)
  const angle=random(seed,n+480)*6.28, velocity=1+random(seed,520+n)*(t.id===0?1.6:5)
  return {wind:{x:Math.sin(angle)*velocity,z:Math.cos(angle)*velocity},
    temperatureC:Math.round(14+random(seed,n+600)*15),rain:random(seed,n+650)<.2?.4:0}
}
export function venue(_base:Course,t:EventSpec,index:number):Course {
  const h=layout(t,index), round=Math.floor(index/18)
  // Terrain stays fixed between rounds. Both rendering and collision use
  // the assigned layout, with full-size greens, tee boxes and fairway widths.
  const hole=!t.stage && (t.teeYards || (t.teeAge!==undefined && t.teeAge<18))
    ? {id:'tour-'+h.club.id+'-'+h.number+'-'+round+'-age'+t.teeAge,number:h.number,par:h.par,
       pin:h.pin,tee:h.tee,length:distance(h.tee,h.pin),terrain:new TourTerrain(layout(t,index%18))}
    : playable(h,round)
  return {id:'tour-'+t.week+'-'+t.id,name:h.club.name,holes:[hole]}
}

