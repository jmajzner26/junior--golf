import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Mesh,Raycaster,Vector3} from 'three'
import {clubModel} from '../src/animations/clubs.ts'
import {tune} from '../src/career/equipment.ts'
import {catalog} from '../src/data/clubs.ts'
import {advancedBag} from '../src/gameplay/bag.ts'

test('every fitted head has its own geometry and a face at the calibrated impact point',()=>{
  const bag=advancedBag(60)
  const seen=new Map()
  for(const item of catalog){
    const club=tune(bag.find(c=>c.id===item.slot),item)
    const {root,loft,label}=clubModel(club)
    root.updateMatrixWorld(true)
    const normal=new Vector3(0,Math.sin(loft),-Math.cos(loft))
    const radius=.021335
    const ray=new Raycaster(normal.clone().multiplyScalar(radius),normal.negate())
    const hit=ray.intersectObject(root,true)[0]
    assert.ok(hit&&Math.abs(hit.distance-radius)<.0001,item.id+' face at '+hit?.distance)
    assert.ok(label.anchor.parent&&label.width>0&&label.height>0,item.id)
    // Compare geometry without using model names, materials or trim colors.
    const bounds=[]
    root.traverse(obj=>{
      if(!(obj instanceof Mesh))return
      const {min,max}=new Box3().setFromObject(obj)
      for(const v of [...min.toArray(),...max.toArray()]){
        assert.ok(Number.isFinite(v),item.id)
        bounds.push(Math.round(v*100000))
      }
      obj.geometry.dispose()
      obj.material.dispose()
    })
    const key=item.slot+' '+bounds.join(',')
    assert.ok(!seen.has(key),item.id+' repeats '+seen.get(key))
    seen.set(key,item.id)
  }
})
