// Game tuning only. These scores and coin prices aren't manufacturer specifications.
// A saved item is identified by its bag position and stable model code, never its row.
export const slots={
  D:'Driver','3W':'3 Wood','5W':'5 Wood','4I':'4 Iron / Hybrid','5I':'5 Iron',
  '6I':'6 Iron','7I':'7 Iron','8I':'8 Iron','9I':'9 Iron',PW:'Pitching wedge',
  '50':'50° Wedge','54':'54° Wedge','60':'60° Wedge',P:'Putter'
}
export type SlotId=keyof typeof slots
export const positions=['D','3W','5W','4I','5I','6I','7I','8I','9I','PW','50','54','60','P'] as const satisfies readonly SlotId[]
// Each matching set has one shop SKU and seven independently playable clubs.
export const ironSlots=['4I','5I','6I','7I','8I','9I','PW'] as const
export type IronSlot=typeof ironSlots[number]
export const isIronSlot=(slot:SlotId):slot is IronSlot=>ironSlots.some(k=>k===slot)
export const attributes=['Forgiveness','Accuracy','Distance','Spin'] as const
export type Ratings=Record<typeof attributes[number],number>
export const levels=['Stock','Club','Select','Pro','Elite','Tour']
type Spec=[code:string,brand:string,model:string,level:number,forgiveness:number,accuracy:number,distance:number,spin:number]
const drivers:Spec[]=[
  ['m2','TaylorMade','M2',1,66,61,69,60],
  ['xr16','Callaway','XR 16',1,70,64,65,61],
  ['g400','PING','G400 Max',2,84,70,68,64],
  ['f9','Cobra','KING F9 Speedback',2,71,70,79,69],
  ['sim2','TaylorMade','SIM2 Max',3,83,75,83,72],
  ['tsi2','Titleist','TSi2',3,78,85,80,78],
  ['ltdx','Cobra','LTDx',3,76,77,89,77],
  ['smoke','Callaway','Paradym Ai Smoke Max',4,91,88,89,81],
  ['qi10','TaylorMade','Qi10 Max',4,98,86,85,82],
  ['g430','PING','G430 Max 10K',4,99,91,84,79],
  ['gt2','Titleist','GT2',5,90,98,93,94],
  ['qi35','TaylorMade','Qi35',5,94,94,97,91],
  ['qi4d','TaylorMade','Qi4D',5,97,97,100,95]
]
const woods:Spec[]=[
  ['m2','TaylorMade','M2',1,66,63,70,61],
  ['xr','Callaway','XR',1,70,67,64,65],
  ['g410','PING','G410',2,82,74,68,70],
  ['f9','Cobra','KING F9',2,72,73,80,67],
  ['sim2','TaylorMade','SIM2 Max',3,85,74,84,79],
  ['tsi2','Titleist','TSi2',3,78,87,80,82],
  ['rogue','Callaway','Rogue ST Max',3,87,81,84,75],
  ['g430','PING','G430 Max',4,97,90,85,82],
  ['qi10','TaylorMade','Qi10',4,90,86,92,87],
  ['smoke','Callaway','Paradym Ai Smoke Max',4,91,92,90,87],
  ['gt2','Titleist','GT2',5,90,98,93,96],
  ['qi35','TaylorMade','Qi35',5,93,93,98,89],
  ['qi4d','TaylorMade','Qi4D',5,96,96,99,95]
]
const irons:Spec[]=[
  ['x2','Callaway','X2 Hot',1,68,66,71,60],
  ['rsi','TaylorMade','RSi 1',1,72,68,64,66],
  ['g400','PING','G400',2,84,73,74,67],
  ['ap2','Titleist','718 AP2',2,64,84,69,82],
  ['sim2','TaylorMade','SIM2 Max',3,87,78,88,71],
  ['zx5','Srixon','ZX5 Mk II',3,80,86,82,85],
  ['jpx','Mizuno','JPX923 Forged',3,75,89,80,90],
  ['qi','TaylorMade','Qi',4,97,83,97,76],
  ['i230','PING','i230',4,83,95,82,95],
  ['apex','Callaway','Apex Ai200',4,90,91,93,87],
  ['p790','TaylorMade','P790',5,93,94,99,89],
  ['p770','TaylorMade','P770',5,89,98,94,97],
  ['t150','Titleist','T150',5,87,99,92,99]
]
const hybrids:Spec[]=[
  ['hy-m2','TaylorMade','M2 Rescue',1,75,62,74,60],
  ['hy-g410','PING','G410 Hybrid',2,85,74,82,69],
  ['hy-sim','TaylorMade','SIM2 Max Rescue',3,89,82,86,78],
  ['hy-qi10','TaylorMade','Qi10 Rescue',4,94,89,94,84],
  ['hy-gt','Titleist','GT2 Hybrid',5,96,96,97,91]
]
const wedges:Spec[]=[
  ['588','Cleveland','588 RTX',1,64,66,60,74],
  ['md3','Callaway','Mack Daddy 3',1,66,68,68,71],
  ['sm6','Titleist','Vokey SM6',2,68,77,70,84],
  ['cbx','Cleveland','CBX 2',2,87,72,74,76],
  ['mg2','TaylorMade','MG2',3,78,84,80,86],
  ['jaws','Callaway','JAWS MD5',3,82,83,82,89],
  ['sm8','Titleist','Vokey SM8',3,76,89,79,92],
  ['rtx6','Cleveland','RTX 6 ZipCore',4,89,90,89,95],
  ['sm9','Titleist','Vokey SM9',4,86,95,88,97],
  ['s159','PING','s159',4,95,92,91,91],
  ['mg4','TaylorMade','MG4',5,94,96,94,98],
  ['sm10','Titleist','Vokey SM10',5,93,99,94,100]
]
const putters:Spec[]=[
  ['anser','PING','Anser 2',1,62,73,66,65],
  ['rossie','Odyssey','White Hot Rossie',1,73,67,64,71],
  ['cleveland','Cleveland','Huntington Beach 1',2,70,80,77,76],
  ['2ball','Odyssey','White Hot OG 2-Ball',2,84,78,74,78],
  ['tp','TaylorMade','TP Hydro Blast Soto',3,76,87,83,82],
  ['seven','Odyssey','Tri-Hot 5K Seven',3,91,84,81,86],
  ['spiderx','TaylorMade','Spider X',3,92,86,83,87],
  ['ai','Odyssey','Ai-ONE Jailbird Mini',4,97,91,91,89],
  ['newport','Scotty Cameron','Super Select Newport 2',4,82,98,94,95],
  ['spider','TaylorMade','Spider Tour',4,98,93,91,93],
  ['phantom','Scotty Cameron','Phantom 5.5',5,97,98,95,96],
  ['fastback','Scotty Cameron','Studio Style Fastback 1.5',5,96,99,97,98]
]
export type Item={
  id:string; sku:string; code:string; slot:SlotId; brand:string; model:string; level:number; price:number
  ratings:Ratings; overall:number; hybrid:boolean
}
function item(slot:SlotId,[code,brand,model,level,Forgiveness,Accuracy,Distance,Spin]:Spec):Item{
  const hybrid=code.startsWith('hy-')
  const set=isIronSlot(slot)&&!hybrid
  const id=slot+'-'+code
  const sku=set?'irons-'+code:id
  // Seven irons cost about five singles at the original per-club rates.
  const factor=set?1.2:slot==='D'?1:slot==='3W'||slot==='5W'?.66:hybrid?.54:slot==='P'?.6:.32
  const overall=Math.round((Forgiveness+Accuracy+Distance+Spin)/4)
  const base=[0,150,300,510,770,1050][level]
  const premium=code==='qi4d'?150:Math.min(110,Math.max(0,overall-[55,65,73,81,89,94][level])*20)
  return {id,sku,code,slot,brand,model,level,hybrid,overall,
    price:level?Math.round((base+premium)*factor/5)*5:0,
    ratings:{Forgiveness,Accuracy,Distance,Spin}}
}
export const catalog=positions.flatMap(slot=>{
  const models=slot==='D'?drivers:slot==='P'?putters:slot==='3W'||slot==='5W'?woods:
    slot==='4I'?[...irons,...hybrids]:slot.endsWith('I')||slot==='PW'?irons:wedges
  return [item(slot,['stock','Academy','Standard',0,55,55,55,55]),...models.map(m=>item(slot,m))]
})
export const byId=new Map(catalog.map(c=>[c.id,c]))
export const stock=(slot:SlotId)=>byId.get(slot+'-stock')!
export const isIronSet=(item:Item)=>isIronSlot(item.slot)&&!item.hybrid
export const setClub=(item:Item,slot:IronSlot)=>byId.get(slot+'-'+item.code)!
export const shopItems=catalog.filter(c=>!isIronSet(c)||c.slot==='7I')
const products=new Map(shopItems.map(c=>[c.sku,c]))
// The old locker saved individual iron IDs. Keep the ledger and paid prices intact.
export const product=(id:string)=>products.get(id)??byId.get(id)
