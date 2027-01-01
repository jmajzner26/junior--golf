export const skills = ['Driving distance','Driving accuracy','Long irons','Short irons','Wedges','Chipping','Bunker play','Putting','Mental toughness','Course management','Consistency','Fitness'] as const
export const activities = [
  'Driving practice','Iron practice','Wedge practice','Putting','Short game','Private lessons',
  'Gym','Practice rounds','Schoolwork','Rest','Tournament travel'
] as const
export type Skill = typeof skills[number]
export type Activity = typeof activities[number]
export type Plan = Record<Activity,number>
export const focus: Record<Activity,Skill[]> = {
  'Driving practice':['Driving distance','Driving accuracy'],
  'Iron practice':['Long irons','Short irons'],
  'Wedge practice':['Wedges','Bunker play'],
  Putting:['Putting'], 'Short game':['Chipping','Bunker play'],
  'Private lessons':[], Gym:['Fitness','Driving distance'],
  'Practice rounds':['Course management','Mental toughness','Consistency'],
  Schoolwork:[], Rest:[], 'Tournament travel':[]
}
export const budgets = { Limited:1800, Comfortable:4500, Generous:9000 }
export const equipment = [
  {name:'Driver fitting', effect:'Driving distance', boost:4, cost:300},
  {name:'Forgiving irons', effect:'Long irons', boost:5, cost:550},
  {name:'Scoring wedges', effect:'Wedges', boost:4, cost:210},
  {name:'Balanced putter', effect:'Putting', boost:4, cost:175},
  {name:'Practice net', effect:'Consistency', boost:3, cost:110}
] as const
export const schools = [
  {name:'Hudson State',state:'NY',gpa:2.8,average:77,points:75,tier:0},
  {name:'Atlantic Tech',state:'NJ',gpa:3.2,average:75,points:140,tier:2},
  {name:'Palmetto University',state:'SC',gpa:3,average:73,points:225,tier:2},
  {name:'Pacific Heights',state:'CA',gpa:3.6,average:71,points:325,tier:5}
]
export const tours = [
  {name:'Local',org:'Greenway Juniors',fee:45,travel:2,size:24,points:40,holes:18,stars:0,lead:0},
  {name:'Metropolitan',org:'City Links Tour',fee:80,travel:3,size:36,points:65,holes:18,stars:0,lead:0},
  {name:'Regional',org:'Compass Junior Series',fee:155,travel:5,size:48,points:95,holes:36,stars:2,lead:1},
  {name:'State',org:'State Links Union',fee:125,travel:4,size:14,points:120,holes:36,stars:1,lead:1},
  {name:'National qualifier',org:'Summit Junior Golf',fee:95,travel:5,size:54,points:80,holes:18,stars:0,lead:1},
  {name:'National open',org:'Summit Junior Golf',fee:295,travel:7,size:60,points:170,holes:54,stars:5,lead:2},
  {name:'National invitational',org:'Laurel Invitational Series',fee:345,travel:8,size:42,points:230,holes:54,stars:9,lead:2},
  {name:'National junior amateur',org:'Crown Amateur Union',fee:390,travel:8,size:72,points:330,holes:72,stars:12,lead:3},
  {name:'International',org:'Horizon World Juniors',fee:560,travel:8,size:72,points:420,holes:72,stars:15,lead:3}
]
import { host, tiers } from '../gameplay/venues.ts'
const titles = ['Junior Open','Metro Classic','Regional Championship','State Championship','National Qualifier','National Junior Open','National Invitational','National Junior Amateur Championship','International Junior Championship']
export type Stage='College'|'PGA Tour'
const stops=[
  ['WM Phoenix Open','TPC Scottsdale','Scottsdale',2],
  ['AT&T Pebble Beach Pro-Am','Pebble Beach Golf Links','Pebble Beach',4],
  ['Arnold Palmer Invitational','Bay Hill Club & Lodge','Orlando',18],
  ['THE PLAYERS Championship','TPC Sawgrass','Ponte Vedra Beach',42],
  ['RBC Heritage','Harbour Town Golf Links','Hilton Head',35],
  ['Memorial Tournament','Muirfield Village Golf Club','Dublin',41],
  ['Travelers Championship','TPC River Highlands','Cromwell',1],
  ['TOUR Championship','East Lake Golf Club','Atlanta',30]
] as const
export function schedule(week:number,stage?:Stage) {
  if(stage){
    const pro=stage==='PGA Tour'
    const interval=pro?6:3
    if((week%52)%interval || week%52>=48)return []
    const i=Math.floor((week%52)/interval)%8
    const [title,name,city,course]=stops[i]
    const id=pro?8:5
    return [{...tours[id],id,week,deadline:week,org:stage,name:stage,fee:0,travel:5,
      size:pro?32:36,stars:0,holes:pro?72:54,points:pro?500:200,
      title:pro?title:host({week:i*3,id:1}).city+' Collegiate Invitational',
      venue:pro?{name,city,course}:undefined, routingWeek:i*3,stage}]
  }
  const w=week%52
  return tiers(w).map(id=>{
    const tour=tours[id], holes=id===0&&w%6===3?9:tour.holes
    return {...tour,id,week,holes,deadline:Math.max(0,week-tour.lead),
      stage:undefined,venue:undefined,routingWeek:week,title:host({week,id}).city+' '+titles[id]}
  })
}
export type EventSpec = ReturnType<typeof schedule>[number]
export const states = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ')
export const colors = ['#096b53','#234976','#b74832','#d7a750','#e2e9e7']
export const skinTones = ['#f3c4a0','#d99663','#b5704a','#854932','#543327']
export const firstYear = 2027
export const limit = 24

