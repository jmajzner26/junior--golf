// Independently intersect generated triangles, including points off the grid.
import assert from 'node:assert/strict'
import * as T from 'three'
import {courses} from './generator.ts'
import {land} from '../graphics/land.ts'

const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
let count=0,worst=0
for(const course of courses)for(const hole of course.holes){
  const scene=new T.Scene(),layout=hole.layout()
  const texture=new T.Texture()
  land(scene,texture,layout)
  const checks=[...hole.boxes,...hole.pins]
  for(let j=0;j<12;j++)checks.push({x:Math.sin(j*29.4)*47,z:-layout.length*(j+.27)/12})
  for(const {x,z} of checks){
    const tile=scene.children[Math.floor((32-z)/32)]
    ray.set(new T.Vector3(x,120,z),down)
    const [hit]=ray.intersectObject(tile)
    assert.ok(hit,hole.id+' has an open seam')
    const delta=Math.abs(hit.point.y-hole.terrain.sample(x,z).height)
    worst=Math.max(worst,delta)
    assert.ok(delta<.00001,hole.id+' '+delta)
    count++
  }
  for(const tile of scene.children)tile.geometry.dispose()
  scene.children[0].material.dispose()
  texture.dispose()
}
console.log(count,'terrain checks, maximum height error',worst,'m')
