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
// Save the flight's age with the draw. Older saves without a tee assignment
// keep their original distances, even when viewed in a later season.
export function tournamentTees(t:EventSpec,startingAge:number):EventSpec {
  return t.stage?t:{...t,teeAge:startingAge+Math.floor(t.week/52)}
}

// Ages 12–17. Full back tees at 18. Keep forced carries in iron range
// by compressing the spread of par 3s more than the longer holes.
const juniorTees=[
  {scale:.66,short:80,long:115},
  {scale:.71,short:84,long:124},
  {scale:.76,short:88,long:136},
  {scale:.82,short:91,long:148},
  {scale:.92},{scale:.96}
]
function juniorLayout(t:EventSpec,index:number) {
  const h=routing(t,index)
  const tees=t.teeAge===undefined?undefined:juniorTees[t.teeAge-12]
  if(!tees)return h
  const base=routing(t,index%18)
  const target=base.par===3 && tees.short!==undefined
    ? tees.short+(tees.long-tees.short)*clamp((base.yards-96)/110,0,1)
    : base.yards*tees.scale
  const scale=Math.round(target)/base.yards
  // Scale the route around the tee, retaining the daily cup and tee offsets.
  const run=base.run*scale
  const pin={x:base.pin.x*scale+(h.pin.x-base.pin.x),z:-run+(h.pin.z-base.pin.z)}
  const yards=Math.round(distance(h.tee,pin)/YARD)
  return {...h,run,pin,yards,bend:h.bend*scale,rise:h.rise*scale,
    long:yards>385,difficulty:base.difficulty+(yards-base.yards)/300}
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
  // the forward layout, with full-size greens, tee boxes and fairway widths.
  const hole=t.teeAge!==undefined && t.teeAge<18 && !t.stage
    ? {id:'tour-'+h.club.id+'-'+h.number+'-'+round+'-age'+t.teeAge,number:h.number,par:h.par,
       pin:h.pin,tee:h.tee,length:distance(h.tee,h.pin),terrain:new TourTerrain(layout(t,index%18))}
    : playable(h,round)
  return {id:'tour-'+t.week+'-'+t.id,name:h.club.name,holes:[hole]}
}

