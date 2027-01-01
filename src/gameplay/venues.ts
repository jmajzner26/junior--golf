import { YARD, clamp, distance } from '../shared/units.ts'

// Ordered by event week, then tour tier. The same annual fixture returns to its home club.
const hosts = [
  'Edmonton|Aspen Bend|boreal','Rye|West Sound|park','Tucson|Copper Wash|desert','Charleston|Egret Inlet|marsh',
  'Monterey|Windglass|links','Denver|Quartz Summit|alpine','Madison|Crane Lake|meadow',
  'Savannah|Osprey Landing|marsh','Phoenix|Sunset Arroyo|desert','Portland|Timber Falls|forest','Miami|Coral Keys|islands',
  'Boston|Common Hill|park','Boulder|Blue Divide|alpine','Boise|Sagebrush Run|desert','San Diego|Breaker Point|links',
  'Huntington|Walnut Grange|park','Nashville|Bluegrass Hollow|meadow','Minneapolis|Birchwater|boreal','Orlando|Sabals Reserve|islands',
  'Reno|Granite Pass|alpine','Newark|Briar Creek|park','Austin|Golden Bluff|desert','Albany|North Hollow|forest','Kiawah|Heron Sands|marsh',
  'Bend|Red Fir|forest','Chicago|Lakehaven|park','Naples|Cypress Isle|islands','St Andrews|Whistling Brae|links',
  'Tulsa|Prairie Star|meadow','Seattle|Cascade Sound|forest','Atlanta|White Magnolia|park','Salt Lake City|Alpine Basin|alpine',
  'Halifax|Grey Cove|links','Tampa|Mangrove Bay|islands','Asheville|Emerald Range|alpine','Hilton Head|Mariner Marsh|marsh',
  'Lincoln|Little Bluestem|meadow','Baltimore|Foxcroft|park','Santa Fe|Painted Canyon|desert','Vancouver|Deepwood|boreal','Pinehurst|Longleaf Heath|forest',
  'Cleveland|Copper Beech|park','Jacksonville|Sawgrass Reach|marsh','Calgary|Glacier Run|alpine','Pebble Bay|Sea Lantern|links',
  'Charlotte|Dogwood Run|forest','Dallas|Honey Creek|meadow','Toronto|Kingfisher Lake|boreal','Buffalo|Canal Oaks|park','Scottsdale|Ocotillo Valley|desert',
  'Providence|Narragansett Head|links','San Juan|Playa Verde|islands','Pittsburgh|Iron Hills|forest','Bismarck|High Plains|meadow',
  'Anchorage|Aurora Pines|boreal','Honolulu|Koa Point|islands','Las Vegas|Crimson Mesa|desert','New Orleans|Teal Bayou|marsh',
  'Louisville|Mare Hill|meadow','St Louis|River Elm|park','Victoria|Sea Cliff|links','Aspen|Silver Crags|alpine',
  'Ottawa|White Spruce|boreal','Richmond|Red Maple|forest','Fort Myers|Pelican Cut|marsh','Sydney|Southern Cross|islands'
]

export const landscapes = {
  // fairway, rough, green, local relief, skyline, tree density
  boreal:  ['#559450','#284e39','#8cbc57', 6, 44, .82],
  park:    ['#71ad51','#396c34','#96ce68', 4, 23, .62],
  desert:  ['#a0ad50','#b27c46','#a8c869', 7, 88, .09],
  marsh:   ['#75a850','#667537','#a9c55d', 2, 12, .32],
  links:   ['#b5b561','#a58448','#bacc6e', 6, 22, .04],
  alpine:  ['#529857','#385d3f','#90c060',14,174, .72],
  meadow:  ['#a2bb60','#97894a','#b2d76b', 5, 27, .19],
  forest:  ['#478844','#224d30','#89bb4d', 9, 64, .98],
  islands: ['#83c850','#508238','#b9df65', 2, 18, .26]
} as const
export type Region=keyof typeof landscapes
export const clubs=hosts.map((line,id)=>{
  const [city,name,region]=line.split('|')
  return {id,city,name,region:region as Region}
})
export type Club=typeof clubs[number]
type Slot={week:number;id:number;title?:string}
const slots=new Map<number,Club>()
export function tiers(w:number) {
  if(w>=48||w%3!==0)return []
  const ids=[0,1,2]
  if(w===15||w===33) ids.push(3)
  if(w%9===0)ids.push(4)
  if(w%9===6)ids.push(5)
  if(w===12||w===30||w===42)ids.push(6)
  if(w===27)ids.push(7)
  if(w===45)ids.push(8)
  return ids
}
for(let w=0;w<48;w+=3)for(const id of tiers(w))slots.set(w*10+id,clubs[slots.size])
if(slots.size!==clubs.length)throw Error('Each tour event needs a host')
export function host(t:Slot) {
  return slots.get((t.week%52)*10+t.id) ?? clubs[0]
}

export function stream(seed:number) {
  let x=seed|0
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
function shuffle<T>(list:T[],r:()=>number) {
  for(let n=list.length-1;n>0;n--){
    const i=Math.floor(r()*(n+1))
    ;[list[i],list[n]]=[list[n],list[i]]
  }
  return list
}
// Ten two-shot routings, four short holes and four three-shot routings.
// Shuffle within par groups, keeping a balanced front and back nine.
const features=[
  'Early dogleg','Late dogleg','Split fairway','Cape','Punch bowl','Crossing creek',
  'Driveable saddle','Double bend','Narrow chute','Sandy waste',
  'Island green','Redan','Drop shot','Peninsula',
  'Three terraces','Lake shortcut','Serpentine','Twin carries'
]
const cards=clubs.map(club=>{
  const rand=stream(99431+club.id*90667)
  const three=shuffle([10,11,12,13],rand),four=shuffle([0,1,2,3,4,5,6,7,8,9],rand),five=shuffle([14,15,16,17],rand)
  const side=()=>[four.pop()!,...shuffle([three.pop()!,four.pop()!,five.pop()!,four.pop()!,three.pop()!,four.pop()!,four.pop()!,five.pop()!],rand)]
  const order=[...side(),...side()]
  if(club.id===0)order.splice(0,18,0,10,16,2,5,12,6,15,7,9,11,1,14,4,8,13,17,3)
  return order.map((kind,i)=>{
    const par=kind<10?4:kind<14?3:5
    const seed=41957*(club.id+1)+7919*i
    const r=stream(seed)
    const yards=Math.round((par===3?[113,157,179,132][kind-10]:par===5?[482,519,544,465][kind-14]:
      [385,409,371,356,402,340,287,420,389,368][kind])+r()*45-17)
    const direction=r()>.5?1:-1
    const offset=direction*(12+r()*33)
    const run=Math.sqrt((yards*YARD)**2-offset**2)
    const width=13+r()*8
    const bend=direction*(29+r()*31)
    const crest=.32+r()*.32
    const water=[3,5,10,13,15,17].includes(kind) ||
      r()<(['marsh','islands','boreal'].includes(club.region)?.61:club.region==='desert'?.03:.21)
    const phase=r()*6.28
    const rise=(kind===12?-.98:r()*2-1)*landscapes[club.region][3]
    const tilt=(r()-.5)*1.45
    const greenWidth=10+r()*6,greenDepth=11+r()*7
    const tee={x:0,z:0},pin={x:offset,z:-run}
    return {club,kind,feature:features[kind],seed,number:i+1,par,yards,run,tee,pin,width,bend,crest,
      water,phase,rise,tilt,greenWidth,greenDepth,long:yards>385,
      difficulty:(yards-(par===3?165:par===4?370:490))/300+(water?.08:0)+(18-width)*.012}
  })
})
export type Design=typeof cards[number][number]
export const courseCard=(club:Club)=>cards[club.id]
export function routing(t:Slot,index:number) {
  const h=cards[host(t).id][index%18],round=Math.floor(index/18)%4
  if(!round)return h
  const pin={x:h.pin.x+[0,-3,3,1][round],z:h.pin.z+[0,3,2,-4][round]}
  const tee={x:[0,2,-2,1][round],z:[0,-2,2,-1][round]}
  return {...h,pin,tee,yards:Math.round(distance(pin,tee)/YARD)}
}

// Lateral displacement from the direct line. Each dogleg has two distinct
// landing corridors. The fairway rejoins the green at the end of the route.
export function spine(h:Design,u:number) {
  const t=clamp(u,0,1),b=h.bend
  const arc=(k:number)=>Math.sin(Math.PI*.5*(t<k?t/k:(1-t)/(1-k)))
  const straight=h.pin.x*t
  const wave=Math.sin(2*Math.PI*t)
  const offsets=[
    arc(.34)*b,arc(.67)*-b,arc(.5)*b*.26,arc(h.crest)*b*1.14,
    arc(.55)*b*.65, wave*b*.57, -arc(.51)*b*.47, wave*b*.86,
    arc(.76)*b*.49,Math.sin(3*Math.PI*t)*b*.42,
    0,arc(.55)*b*.31, -arc(.6)*b*.22, arc(.4)*b*.44,
    Math.sin(3*Math.PI*t)*b*.72, -arc(.6)*b*1.11, wave*b, wave*b*.54
  ]
  return straight+offsets[h.kind]+Math.sin(t*Math.PI*3+h.phase)*Math.sin(Math.PI*t)*5
}

