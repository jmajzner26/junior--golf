import { firstYear, schools, skills, states, type EventSpec, type Skill } from './career.ts'
import type { Course, Weather } from '../shared/index.ts'
import { clamp, distance, YARD } from '../shared/units.ts'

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

// Tee and pin variants stay inside the shared Pine Valley terrain used by the renderer.
const pars=[4,3,5,4,4,3,4,5,4,4,5,3,4,4,5,3,4,4]
const lengths=[375,151,422,341,399,192,317,426,389,362,419,165,390,329,425,203,377,408]
export function layout(t:EventSpec,index:number) {
  const n=index%18, par=pars[n], seed=t.week*17+t.id
  const nominal=lengths[n]+Math.round((random(seed,index+90)-.5)*16)
  const pin={x:random(seed,index+200)*14-7,z:-420*YARD+(par===5?-4:random(seed,index+280)*12-6)}
  const tee=par===5?{x:random(seed,index+300)*2-1,z:random(seed,index+100)*4+.5}:
    {x:(random(seed,index+300)-.5)*16,z:Math.min(-15,pin.z+nominal*YARD)}
  const yards=Math.round(distance(tee,pin)/YARD)
  return {par,tee,pin,yards,number:n+1,difficulty:(yards-(par===3?165:par===4?370:465))/280+t.id*.024+Math.abs(pin.x)*.012,
    water:par!==3 && yards>=310, long:yards>385}
}
export function weather(t:EventSpec,index:number):Weather {
  const seed=t.week*23+t.id, n=Math.floor(index/3)
  const angle=random(seed,n+480)*6.28, velocity=1+random(seed,520+n)*5
  return {wind:{x:Math.sin(angle)*velocity,z:Math.cos(angle)*velocity},
    temperatureC:Math.round(14+random(seed,n+600)*15),rain:random(seed,n+650)<.2?.4:0}
}
export function venue(base:Course,t:EventSpec,index:number):Course {
  const {number,par,tee,pin}=layout(t,index)
  const terrain=base.holes[0].terrain
  return {id:'tour-'+t.week+'-'+t.id,name:t.title,holes:[{number,par,tee,pin,length:distance(tee,pin),terrain,id:'hole-'+index}]}
}

