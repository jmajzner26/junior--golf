import { schools as foundingPrograms } from './career.ts'

// Game calendar windows are measured in weeks before graduation.
export const divisions=['Division I','Division II','Division III','NAIA','Junior college'] as const
export type Division=typeof divisions[number]
export interface Rule {contact:number; visit:number; offer:number; signing:number; athletic:boolean; starts:number}
export const windows:Record<Division,Rule>={
  'Division I':{contact:116,visit:98,offer:104,signing:36,athletic:true,starts:4},
  'Division II':{contact:132,visit:112,offer:96,signing:34,athletic:true,starts:4},
  'Division III':{contact:152,visit:120,offer:82,signing:30,athletic:false,starts:3},
  'NAIA':{contact:164,visit:128,offer:112,signing:42,athletic:true,starts:3},
  'Junior college':{contact:184,visit:140,offer:94,signing:44,athletic:true,starts:2}
}
const originals=foundingPrograms.slice(0,4).map((p,i)=>({...p,city:['Rye','Paramus','Greenville','Irvine'][i]}))
const locations='NY Rye|NJ Paramus|CA Irvine|FL Jupiter|PA Erie|SC Aiken|TX Plano|GA Athens|MA Newton|CT Stamford|AZ Mesa|OH Dublin|VA Richmond|NC Cary|AL Auburn|OR Bend|CO Boulder|IL Evanston|MI Troy|TN Franklin|WA Tacoma|IN Carmel|UT Provo|MO Columbia|KY Lexington|OK Tulsa|MN Duluth|KS Lawrence|IA Ames|WI Madison|VT Burlington|ME Portland|MD Annapolis|RI Newport|DE Dover|AR Conway|NE Omaha|NV Reno|ID Boise|MT Bozeman|NH Concord|LA Monroe|HI Honolulu|NM Taos|MS Jackson|SD Pierre|ND Fargo|AK Juneau|WV Charleston|WY Casper'.split('|')
const prefixes='Alder Bracken Copper Driftwood Eastmere Foxhaven Granite Hawthorn Ironwood Juniper Kestrel Linden Mariner Northwood Orchard Peregrine Quarry Ridgewood Summit Timber Union Vale Walnut Westhaven Yorkstone'.split(' ')
const suffixes=['Bluff','Cove','Falls','Glen','Harbor','Lake','Meadows','Point','Rock','Springs']
const types=['University','State','College','Institute','Community College']
const first='Alex Mia Jalen Harper Luca Rafael Kira Paige Oliver Sam Blake Ellis Drew Remy Cameron Avery Jayden Talia Cole Nico'.split(' ')
const last='Marsh Yang Avery Novak Rios Carter Miller Choi Nolan Pike Green Alvarez Jones Price Tate Diaz Morgan Reed Shah Bell Chen Long Kim Cole Davis Silva Cruz Watts Blake Scott'.split(' ')
const colors=['#0a564e','#27467c','#823d46','#4b527f','#714929','#285769','#53316b','#255439']
const mix=(n:number,k:number)=>Math.floor(10000*Math.abs(Math.sin((n+3)*47.1+k*83.8)))
export function rosterName(seed:number){
  return first[seed%first.length]+' '+last[Math.floor(seed/first.length)%last.length]
}
function generate(id:number){
  const d=Math.floor(id/50),division=divisions[d]
  const [state,city]=locations[(id*17+d*9)%50].split(' ')
  const prestige=id<4?[65,75,85,95][id]:Math.min(99,46+mix(id,1)%56-5*d)
  const academic=38+mix(id,2)%60
  const average=Math.round(89-prestige*.187+d*.85)
  const fallback={
    name:prefixes[id%25]+' '+suffixes[Math.floor(id/25)]+' '+types[d],city,state,
    average,gpa:Math.round((1.55+academic*.022)*10)/10,
    points:Math.max(10,Math.round((prestige-40)*4-d*18)),
    tier:prestige>=88?5:prestige>=73?2:0
  }
  const base=originals[id]??fallback
  const facilities=Math.min(100,Math.round(prestige*.6)+22+mix(id,3)%24)
  const coaching=52+mix(id,4)%48
  const development=Math.round(.55*coaching+.3*facilities+15-mix(id,5)%12)
  const needs=id<4?3:1+mix(id,8)%4
  const seats=d===4?2:4
  const roster=Array.from({length:8+mix(id,9)%5},(_,i)=>({
    name:rosterName((id*37+i*83)%600),year:1+i%seats,
    average:Math.round((base.average-3.8+(mix(id,i+30)%72)/10)*10)/10
  })).sort((a,b)=>a.average-b.average)
  return {...base,id,division,prestige,facilities,coaching,development,needs,roster,
    academic:id<4?Math.round((base.gpa-1.55)/.022):academic,
    tuition:Math.round((d===4?7000:18000)+mix(id,6)%(d===4?70:260)*100),
    coach:rosterName((id*23+101)%600),color:colors[mix(id,7)%colors.length],
    aidPool:windows[division].athletic?needs*(40+mix(id,10)%49):0,
    rank:0,years:seats}
}
export type Program=ReturnType<typeof generate>
export const schools=Array.from({length:250},(_,id)=>generate(id))
const strength=(p:Program)=>p.prestige+p.coaching*.25+p.facilities*.15-p.roster[4].average
for(const d of divisions)schools.filter(s=>s.division===d).sort((a,b)=>strength(b)-strength(a))
  .forEach((s,i)=>{s.rank=i+1})

