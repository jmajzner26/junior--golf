import type { Season } from './season.ts'
import { junior } from '../data/fields.ts'
import { skills, type Skill } from '../data/career.ts'

export interface Progress {
  version:1
  level:number
  xp:number
  available:number
}
export const progress=(s:Season):Progress=>s.progress??{version:1,level:1,xp:0,available:0}
export const target=(level:number)=>100+10*(level-1)
export function reward(s:Season,xp:number){
  const p=s.progress??=progress(s)
  p.xp+=xp
  while(p.xp>=target(p.level)){
    p.xp-=target(p.level)
    p.level++
    p.available+=3
  }
}
export function upgradeSkill(s:Season,k:Skill){
  const p=progress(s)
  if(!skills.includes(k)||s.tour.practice||s.tour.live||p.available<1||s.ratings[k]>=100)return
  s.ratings[k]=Math.min(100,s.ratings[k]+1)
  p.available--
}
export function qualification(s:Season){
  const starts=s.results.filter(r=>r.week>=(s.stageStart??Infinity))
  const cuts=starts.filter(r=>!r.cut).length
  return {starts:starts.length,cuts,ready:starts.length>=8&&cuts>=3}
}
const pros=['Scottie Scheffler','Rory McIlroy','Xander Schauffele','Collin Morikawa',
  'Viktor Hovland','Hideki Matsuyama','Justin Thomas','Jordan Spieth','Max Homa',
  'Tommy Fleetwood','Ludvig Åberg','Patrick Cantlay','Russell Henley','Keegan Bradley',
  'Tony Finau','Shane Lowry','Wyndham Clark','Sahith Theegala','Corey Conners',
  'Sam Burns','Brian Harman','Matt Fitzpatrick','Jason Day','Adam Scott','Justin Rose',
  'Cameron Young','Robert MacIntyre','Akshay Bhatia','Ben Griffin','Chris Kirk','Tom Kim']

// Append IDs so archived leaderboards retain the original opponents.
export function changeField(s:Season){
  const pro=s.stage==='PGA Tour'
  for(const p of s.tour.players)p.graduated=true
  for(let i=0;i<(pro?pros.length:35);i++){
    const p=junior(s.tour.players.length+1)
    if(pro)[p.first,p.last]=pros[i].split(' ')
    p.age=pro?30:18+i%4
    p.handicap=pro?-5:0
    p.potential=100
    for(const [j,k] of skills.entries())
      p.ratings[k]=(pro?85:67)+(i*7+j*3)%15
    s.tour.players.push(p)
  }
  s.tour.rivals={}
}
