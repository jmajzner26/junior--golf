import { migrateLife } from './life.ts'
import { newLocker,validLocker } from './equipment.ts'
import type { Season } from './season.ts'
import { createCircuit } from './circuit.ts'
import { initialRecruiting, packageFor, relationship } from './recruiting.ts'
import { schools } from '../data/colleges.ts'
import { firstYear } from '../data/career.ts'

export interface Slot { id:number; updated:number; version:2|3; season:Season }
export interface Preferences { manualWind:boolean; unevenLies:boolean; motion:boolean; confirmWeek:boolean; wind:boolean; left:boolean }
export const defaults:Preferences={manualWind:true,unevenLies:true,motion:true,confirmWeek:false,wind:true,left:false}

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
  // A versioned, additive extension keeps existing career slots readable.
  if(!('locker' in slot.season))Object.assign(slot.season,{locker:newLocker()})
  if(!slot.season.locker||!validLocker(slot.season.locker))throw new Error('Unsupported equipment save')
  migrateLife(slot.season,slot.updated)
  slot.season.tour.archive??=slot.season.tour.last?[slot.season.tour.last]:[]
  return {...slot,version:3}
}
// Leave damaged or newer slots untouched. They must not appear to be free
// even if their contents cannot be loaded by this version.
export function readCareers(records:Slot[]) {
  const saved:Slot[]=[],reserved:number[]=[]
  for(const raw of records){
    try {
      const slot=upgrade(raw)
      const {season:s}=slot
      if(!Number.isFinite(slot.updated)||!Number.isInteger(s.week)||!s.plan||!s.ratings||
        !s.tour?.players?.length||!s.recruiting||!Array.isArray(s.inbox)||
        !Array.isArray(s.gear)||!Array.isArray(s.results)||s.schools?.length!==schools.length)
        throw new Error('Incomplete career')
      saved.push(slot)
    } catch {if(raw?.id!=null)reserved.push(raw.id)}
  }
  return {saved,reserved}
}
export async function loadSlots() {
  return readCareers(await transaction('slots','readonly',t=>t.getAll()))
}

// Compare and write in one transaction, including creates and deletes. An old
// tab cannot replace a newer career or resurrect a deleted one.
function changeSlot(id:number,expected?:number,next?:Slot){
  return transaction('slots','readwrite',table=>{
    const read=table.get(id)
    read.onsuccess=()=>{
      if(expected===undefined ? read.result!==undefined : read.result?.updated!==expected){
        table.transaction.abort()
        return
      }
      if(next)table.put({...next,version:3})
      else table.delete(id)
    }
    return read
  })
}
export const saveSlot=(slot:Slot,expected?:number)=>changeSlot(slot.id,expected,slot)
export const deleteSlot=(slot:Slot)=>changeSlot(slot.id,slot.updated)
export const loadPrefs=async():Promise<Preferences>=>({...defaults,...await transaction('settings','readonly',t=>t.get('preferences'))})
export const savePrefs=(prefs:Preferences)=>transaction('settings','readwrite',t=>t.put(prefs,'preferences'))

