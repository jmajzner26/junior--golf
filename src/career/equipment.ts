import { byId,ironSlots,isIronSet,product,setClub,stock,type Item,type SlotId } from '../data/clubs.ts'
import type { Skill } from '../data/career.ts'
import { firstYear } from '../data/career.ts'
import { referenceFlight } from '../physics/flight.ts'
import type { FittedClub } from '../gameplay/bag.ts'
import type { Season } from './season.ts'

export interface Locker {
  version:1
  purchases:{id:string;week:number;price:number}[]
  fitted:Partial<Record<SlotId,string>>
}
export const newLocker=():Locker=>({version:1,purchases:[],fitted:{}})
export function validLocker(l:Locker){
  if(l.version!==1||!Array.isArray(l.purchases)||!l.fitted)return false
  const receipts=new Set<string>(),skus=new Set<string>()
  for(const p of l.purchases){
    const item=product(p.id)
    if(!item?.price||receipts.has(p.id)||!Number.isSafeInteger(p.price)||p.price<=0)return false
    receipts.add(p.id)
    skus.add(item.sku)
  }
  return Object.entries(l.fitted).every(([slot,id])=>{
    const c=byId.get(id)
    return c?.slot===slot&&skus.has(c.sku)
  })
}

// Full play earns the place purse plus field and length adjustments.
// Count regulation holes only. A playoff cannot erase simulation deductions.
const podium=[80,52,36,24,16]
const tierPercent=[0,12,24,35,28,50,65,80,95]
export function purse(tier:number,holes:number,place:number,played:number,cut=false){
  const base=cut?0:podium[place-1]??0
  const field=Math.round(base*tierPercent[tier]/100)
  const length=Math.round((base+field)*(holes===9?-.375:(holes/18-1)*.16))
  const gross=base+field+length
  const manual=Math.min(holes,Math.max(0,played))
  const total=Math.floor(gross*(15*holes+85*manual)/(100*holes))
  return {base,field,length,manual,holes,gross,discount:gross-total,total}
}
export type Reward=ReturnType<typeof purse>
export function wallet(s:Season){
  const earned=s.results.reduce((sum,r)=>sum+(r.reward?.total??0),0)
  const spent=s.locker.purchases.reduce((sum,p)=>sum+p.price,0)
  return {earned,spent,balance:earned-spent}
}
export function fitted(s:Season,slot:SlotId){
  return byId.get(s.locker.fitted[slot]??'')??stock(slot)
}
export const owned=(s:Season,c:Item)=>!c.price||s.locker.purchases.some(p=>product(p.id)?.sku===c.sku)
export function equipped(s:Season,c:Item){
  return isIronSet(c)?ironSlots.every(slot=>fitted(s,slot).sku===c.sku):fitted(s,c.slot).id===c.id
}
export function fitItem(s:Season,id:string){
  const c=product(id)
  if(!c||(!s.stage&&(s.signed!=null||s.week>=(s.profile.graduation-firstYear)*52+22))||s.tour.live||s.tour.practice)return
  if(!owned(s,c)){
    if(wallet(s).balance<c.price)return
    s.locker.purchases.unshift({id:c.sku,week:s.week,price:c.price})
  }
  function equip(item:Item){
    if(item.price)s.locker.fitted[item.slot]=item.id
    else delete s.locker.fitted[item.slot]
  }
  if(isIronSet(c)){
    for(const slot of ironSlots)equip(setClub(c,slot))
  }else equip(c)
}

// Every fit starts with the player's current stock specifications. No stacking.
export function tune(club:FittedClub,c:Item):FittedClub {
  if(!c.price||club.id!==c.slot)return club
  const {Forgiveness,Accuracy,Distance,Spin}=c.ratings
  const putt=club.kind==='putter',driver=club.id==='D'
  const roll=putt?(Spin-55)/45:0
  const forgiveness=Math.min(.995,club.forgiveness+(Forgiveness-55)*.003+.028*roll)
  const dispersion=club.dispersion*(1-(Accuracy-55)*.006-.035*roll)
  const speed=1+(Distance-55)*(putt?.001:driver?.00105:club.kind==='wedge'?.00038:.00065)
  const ballSpeed=club.ballSpeed*speed
  const kind=c.hybrid?'wood':club.kind
  const launch=club.launch+(c.hybrid?.026:0)
  const spinRate=Math.round(club.spinRate*(1+(Spin-55)*(driver?-.0026:.0024)))
  const flight=putt?undefined:referenceFlight(ballSpeed,launch,spinRate)
  const name=(c.hybrid?'4H':club.id)+' · '+c.model
  return {...club,name,modelCode:c.code,kind,launch,ballSpeed,spinRate,forgiveness,dispersion,
    shotHeight:flight?.apex??0,range:flight?.carry??club.range*speed*speed,
    rollout:putt?0:club.rollout*(club.spinRate/spinRate)}
}

const groups:Partial<Record<Skill,SlotId[]>>={
  'Driving distance':['D','D','3W'],'Driving accuracy':['D','D','5W'],
  'Long irons':['4I','5I','6I'],'Short irons':['7I','8I','9I','PW'],
  Wedges:['PW','50','54','60'],Chipping:['50','54','60'],'Bunker play':['54','60'],Putting:['P']
}
// Simulated holes use the same equipped models with a bounded skill equivalent.
export function bagBonus(s:Season,key:Skill){
  const ids=groups[key]
  if(!ids)return 0
  return ids.reduce((sum,id)=>{
    const c=fitted(s,id)
    const focus=key==='Driving distance'?'Distance':key==='Wedges'||key==='Bunker play'?'Spin':'Accuracy'
    return sum+((c.ratings[focus]+c.overall)/2-55)/9
  },0)/ids.length
}
