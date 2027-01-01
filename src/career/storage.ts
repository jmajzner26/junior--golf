import type { Season } from './season.ts'
import { createCircuit } from './circuit.ts'
import { initialRecruiting, packageFor, relationship } from './recruiting.ts'
import { schools } from '../data/colleges.ts'
import { firstYear } from '../data/career.ts'

export interface Slot { id:number; updated:number; version:2|3; season:Season }
export interface Preferences { motion:boolean; confirmWeek:boolean; wind:boolean; left:boolean }
export const defaults:Preferences={motion:true,confirmWeek:false,wind:true,left:false}

function transaction<T>(store:'slots'|'settings',mode:IDBTransactionMode,operation:(table:IDBObjectStore)=>IDBRequest<T>) {
  return new Promise<T>((resolve,reject)=>{
    const open=indexedDB.open('road-to-d1-careers',1)
    open.onupgradeneeded=()=>{
      open.result.createObjectStore('slots',{keyPath:'id'})
      open.result.createObjectStore('settings')
    }
    open.onerror=()=>reject(open.error)
    open.onblocked=()=>reject(new Error('Close older game windows'))
    open.onsuccess=()=>{
      const db=open.result
      try {
        const tx=db.transaction(store,mode)
        const request=operation(tx.objectStore(store))
        tx.oncomplete=()=>resolve(request.result)
        tx.onabort=()=>reject(tx.error)
      } catch(e){reject(e)}
      finally{db.close()}
    }
  })
}
export function upgrade(slot:Omit<Slot,'version'> & {version:number}):Slot {
  if(!slot.season?.profile || ![1,2,3].includes(slot.version))throw new Error('Unsupported career save')
  if(slot.version===1){
    const s=slot.season
    s.tour=createCircuit(firstYear+Math.floor(s.week/52))
    for(const r of s.results){
      r.tier=[0,2,5][r.tier]??0
      Object.assign(r,{strokes:r.score,holes:18,stars:r.place===1?4:r.place<=3?3:1,cut:false})
    }
    if(s.entered!==null){
      const refund=[45,155,385][s.entered]
      s.cash+=refund
      s.ledger.unshift({week:s.week,detail:'Legacy event refund',amount:refund})
      s.entered=null
      s.plan['Tournament travel']=0
    }
  }
  if(slot.version<3){
    const s=slot.season
    s.recruiting=initialRecruiting()
    s.schools=schools.map((p,i)=>{
      const old=s.schools[i]
      const c={...relationship(),...old}
      if(old && (old.contacted>=0||old.offer)){
        c.target=true
        c.intro=old.contacted
        c.replied=true
      }
      c.rivals=s.tour.players.filter(a=>a.graduation===s.profile.graduation && a.commitment===p.name)
        .slice(0,p.needs-Number(!!c.offer)).map(a=>a.id)
      return c
    })
    s.schools.forEach((c,i)=>{
      if(c.offer)c.award=packageFor(s,i,c.offer)
    })
    if(s.signed!==undefined){
      const i=s.signed
      s.recruiting.verbal=i
      s.recruiting.college={programId:i,year:s.profile.graduation,signedWeek:s.week,package:s.schools[i].award??packageFor(s,i),
        golfer:{...s.profile},ratings:{...s.ratings},gpa:s.gpa,handicap:s.handicap}
    }
  }
  slot.season.tour.archive??=slot.season.tour.last?[slot.season.tour.last]:[]
  return {...slot,version:3}
}
export async function loadSlots():Promise<Slot[]> {
  const slots=await transaction('slots','readonly',t=>t.getAll())
  return slots.map(upgrade)
}
// The shell supplies an in-memory slot. Only storage assigns the on-disk schema.
export const saveSlot=(slot:Slot)=>transaction('slots','readwrite',t=>t.put({...slot,version:3}))
export const deleteSlot=(id:number)=>transaction('slots','readwrite',t=>t.delete(id))
export const loadPrefs=async():Promise<Preferences>=>({...defaults,...await transaction('settings','readonly',t=>t.get('preferences'))})
export const savePrefs=(prefs:Preferences)=>transaction('settings','readwrite',t=>t.put(prefs,'preferences'))

