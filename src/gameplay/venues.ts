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

// These clubs have independent cards, including two separate collegiate swings.
// Keep the original junior IDs stable for stored rounds.
const campus=[
  'Rye|Garnet Knoll|park','Denver|Front Range|alpine','Phoenix|Saguaro Run|desert',
  'Boulder|Flatiron Creek|alpine','Boise|Cottonwood Canyon|meadow','Nashville|Hickory Ridge|forest',
  'Minneapolis|North Star Narrows|boreal','Newark|Brick City Hills|park',
  'Eugene|Willamette Pines|forest','Tallahassee|Magnolia Hammock|marsh','Austin|Barton Bluffs|desert',
  'Ann Arbor|Huron Hills|park','Honolulu|Kapua Bay|islands','Chapel Hill|Carolina Grove|forest',
  'Stillwater|Red Prairie|meadow','Stanford|Sand Hill Point|links'
]
const tour=[
  'Scottsdale|TPC Scottsdale|desert','Pebble Beach|Pebble Beach Golf Links|links',
  'Orlando|Bay Hill Club & Lodge|islands','Ponte Vedra Beach|TPC Sawgrass|marsh',
  'Hilton Head|Harbour Town Golf Links|marsh','Dublin|Muirfield Village Golf Club|park',
  'Cromwell|TPC River Highlands|forest','Atlanta|East Lake Golf Club|park'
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
// The minimap, course book and 3D ground use the same host-specific grass.
function grass(region:Region,id:number){
  const [fairway,rough,green]=landscapes[region]
  const dry=region==='links'||region==='desert'||region==='meadow'
  const hues=dry?['#b48140','#ced174','#998441','#b1a152','#738948']:
    ['#417c38','#94b758','#147553','#658536','#93c760','#318478']
  const tint=hues[(id*7+Math.floor(id/3))%hues.length]
  const tone=(hex:string,t:number)=>{
    const channel=(c:string,i:number)=>parseInt(c.slice(i,i+2),16)
    return '#'+[1,3,5].map(i=>Math.round(channel(hex,i)*(1-t)+channel(tint,i)*t)
      .toString(16).padStart(2,'0')).join('')
  }
  return [tone(fairway,.34),tone(rough,.22),tone(green,.16)] as const
}
export const clubs=[...hosts,...campus,...tour].map((line,id)=>{
  const [city,name,region]=line.split('|')
  return {id,city,name,region:region as Region,grass:grass(region as Region,id)}
})
export const collegeClubs=clubs.slice(hosts.length,hosts.length+campus.length)
export const proClubs=clubs.slice(hosts.length+campus.length)
export type Club=typeof clubs[number]
type Slot={week:number;id:number;venue?:{course:number};stage?:string;routingWeek?:number}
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
if(slots.size!==hosts.length)throw Error('Each tour event needs a host')
export function host(t:Slot) {
  if(t.venue&&clubs[t.venue.course])return clubs[t.venue.course]
  // Old college saves predate dedicated courses. Preserve their scorecards.
  if(t.stage&&t.routingWeek!=null)return host({week:t.routingWeek,id:1})
  const club=slots.get((t.week%52)*10+t.id)
  if(!club)throw Error('No tournament venue for week '+t.week+', tier '+t.id)
  return club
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
  'Three terraces','Lake shortcut','Serpentine','Twin carries',
  'Diagonal drive','Boomerang','Centerline pots','Corner bunkers','Perched green','Crossing waste',
  'Run-up green','Stepped fairway','Hourglass','Rolling downs',
  'Postage stamp','Biarritz','Amphitheater','Sand crescent',
  'Double fairway','Long carry','Switchback','Three islands'
]
// The slot keeps its par and nominal yardage. These alternate designs change
// how to play it, so e.g. an island hole isn't a fixture at every course.
function strategy(club:Club,slot:number,seed:number){
  if(club.id===0||club.name==='TPC Sawgrass'&&slot===10||
    club.name==='Pebble Beach Golf Links'&&[12,15].includes(slot))return slot
  if(club.region==='desert'&&[5,10,13,15,17].includes(slot))return slot+18
  if(slot===10&&club.region!=='islands'&&club.region!=='marsh')return 28
  return stream(seed^0x813074)()<.52?slot+18:slot
}

// The host determines the terrain vocabulary. A hole combines an independent
// route through it with an approach, green contour and elevation profile.
const landforms={
  alpine:['ravine','summit','shelf','basin','ridge','lake'],
  links:['coast','dunes','coast','ridge','waste','dunes'],
  islands:['coast','lagoon','coast','lake','shelf','lagoon'],
  marsh:['lagoon','reeds','lake','reeds','shelf','lagoon'],
  desert:['waste','ravine','mesa','ridge','waste','basin'],
  boreal:['lake','ridge','basin','lagoon','shelf','ravine'],
  forest:['shelf','ravine','ridge','basin','summit','lake'],
  park:['basin','ridge','lake','orchard','shelf','orchard'],
  meadow:['dunes','shelf','reeds','ridge','basin','waste']
} as const
type Form=typeof landforms[Region][number]
const formName:Record<Form,string>={
  ravine:'Ravine',summit:'Summit',shelf:'High bank',basin:'Valley',ridge:'Hogsback',
  lake:'Lakeside',coast:'Oceanfront',dunes:'Dunes',waste:'Sand belt',lagoon:'Lagoon',
  reeds:'Wetlands',mesa:'Mesa',orchard:'Orchard'
}
const edmonton:Form[]=['lake','lagoon','ravine','basin','ridge','summit','shelf','lake','orchard',
  'waste','ridge','reeds','summit','basin','orchard','lake','lagoon','shelf']

function architecture(club:Club,i:number,kind:number,seed:number,par:number){
  const r=stream(seed^0x31ad781)
  const choices=landforms[club.region]
  const form:Form=club.id===0?edmonton[i]:
    club.name==='Pebble Beach Golf Links'&&[5,6,7,8,9,16,17].includes(i)?'coast':
    choices[(i*5+club.id+Math.floor(i/6))%choices.length]
  const shore=form==='coast'||form==='lake'||form==='reeds'
  const side=r()<.5?-1:1
  // Measured offsets from the flag line at six equal stations. Set up the
  // landing side and a separately chosen angle of attack into the green.
  const corner=.3+r()*.37
  const exit=(r()-.5)*2
  const entry=(r()-.5)*2
  const swing=.5+r()*.68
  const path=[0]
  for(let j=1;j<6;j++){
    const t=j/6,arc=Math.sin(t*Math.PI)
    const apex=kind===0?.26+r()*.09:kind===1?.65+r()*.1:corner
    const turn=Math.sin(Math.PI*.5*(t<apex?t/apex:(1-t)/(1-apex)))
    const wave=Math.sin(t*Math.PI*2)
    let bend=turn
    switch(kind){
      case 19:case 21:case 1:case 15:bend=-turn;break
      case 2:case 6:case 8:bend=turn*.42;break
      case 3:bend=turn*1.13;break
      case 5:case 7:case 16:case 17:bend=wave*(kind===16?.92:.62);break
      case 18:case 20:case 24:case 26:bend=turn*.22;break
      case 25:case 33:case 34:bend=-wave*.76;break
      case 27:case 35:case 9:case 14:bend=Math.sin(t*Math.PI*3)*.48;break
    }
    // Open water takes one edge. The fairway traces a headland or turns inland.
    path.push(par===3?arc*(kind===10?0:entry*.34):
      bend*swing*.86+arc*(entry*(1-t)+exit*t)*.75+(r()-.5)*.14)
  }
  path.push(0)
  const forcedWet=[3,5,10,13,15,17].includes(kind)&&club.region!=='desert'
  const water=shore||form==='lagoon'||forcedWet
  const teeHeight=kind===12||kind===30?10:form==='summit'?14:form==='ravine'?9:form==='mesa'?7:
    form==='basin'?6:form==='ridge'?4:shore||form==='lagoon'?4.8:2.4
  const approach=kind===24?'open':['open','false front','pot bunkers','cross bunker','runoff','sand apron'][Math.floor(r()*6)]
  return {form,shore,side,path,water,teeHeight,approach,
    greenShape:Math.floor(r()*6),phase2:r()*Math.PI*2,landing:.38+r()*.28,
    startCut:par===3?.52+r()*.26:.08+r()*.16,flow:r()*2-1,
    canopy:(.45+r()*.86)*(form==='orchard'?1.36:form==='dunes'?.22:1)}
}

const cards=clubs.map(club=>{
  const rand=stream(99431+club.id*90667)
  const three=shuffle([10,11,12,13],rand),four=shuffle([0,1,2,3,4,5,6,7,8,9],rand),five=shuffle([14,15,16,17],rand)
  const side=()=>[four.pop()!,...shuffle([three.pop()!,four.pop()!,five.pop()!,four.pop()!,three.pop()!,four.pop()!,four.pop()!,five.pop()!],rand)]
  const order=[...side(),...side()]
  if(club.id===0)order.splice(0,18,0,10,16,2,5,12,6,15,7,9,11,1,14,4,8,13,17,3)
  const move=(kind:number,n:number)=>{
    const at=order.indexOf(kind)
    ;[order[n-1],order[at]]=[kind,order[n-1]]
  }
  if(club.name==='TPC Sawgrass')move(10,17)
  if(club.name==='Pebble Beach Golf Links'){move(12,7);move(15,18)}
  if(club.name==='TPC Scottsdale')move(11,16)
  return order.map((slot,i)=>{
    const par=slot<10?4:slot<14?3:5
    const seed=41957*(club.id+1)+7919*i
    const kind=strategy(club,slot,seed)
    const r=stream(seed)
    const yards=club.name==='Pebble Beach Golf Links'&&i===6?112:Math.round((par===3?[113,157,179,132][slot-10]:par===5?[482,519,544,465][slot-14]:
      [385,409,371,356,402,340,287,420,389,368][slot])+r()*45-17)
    const direction=r()>.5?1:-1
    const offset=direction*(12+r()*33)
    const run=Math.sqrt((yards*YARD)**2-offset**2)
    const width=13+r()*8
    const bend=direction*(29+r()*31)
    const crest=.32+r()*.32
    const profile=architecture(club,i,kind,seed,par)
    const phase=r()*6.28
    const rise=(kind===12?-.72:r()*1.7-.72)*landscapes[club.region][3]
    const tilt=(r()-.5)*1.45
    const greenWidth=kind===28?9:kind===29?10:10+r()*6,greenDepth=kind===28?9:kind===29?23:11+r()*7
    const tee={x:0,z:0},pin={x:offset,z:-run}
    const base=club.region==='desert'&&kind===10?'Sand island':
      club.region==='desert'&&kind===5?'Dry wash':features[kind]
    return {...profile,club,kind,feature:formName[profile.form]+' · '+base,seed,number:i+1,par,yards,run,tee,pin,width,bend,crest,
      phase,rise,tilt,greenWidth,greenDepth,long:yards>385,
      difficulty:(yards-(par===3?165:par===4?370:490))/300+(profile.water?.08:0)+(18-width)*.012}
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

// A smooth spline through each hole's surveyed landing and approach stations.
// Both club selection and terrain sampling follow this same center line.
export function spine(h:Design,u:number) {
  const t=clamp(u,0,1),p=h.path
  const i=Math.min(5,Math.floor(t*6)),f=t*6-i
  const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(6,i+2)]
  const offset=b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  return h.pin.x*t+clamp(h.bend*offset,-65,65)
}
