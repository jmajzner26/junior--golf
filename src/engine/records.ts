/** Records are deliberately independent of the simulation and of any future career save. */
export function bestScore(key:string, strokes?:number):Promise<number|undefined> {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('road-to-d1-practice',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('best')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('best','readwrite')
      const table=tx.objectStore('best')
      const get=table.get(key)
      let best:number|undefined
      get.onsuccess=()=>{
        best=get.result
        if(strokes!==undefined && (best===undefined || strokes<best)) {
          best=strokes
          table.put(best,key)
        }
      }
      tx.oncomplete=()=>resolve(best)
      tx.onabort=()=>reject(tx.error)
      db.close()
    }
  })
}
