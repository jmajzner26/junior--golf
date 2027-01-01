import type { Point, Terrain, TreeCollider, Vector3 } from '../shared/index.ts'
import { RADIUS } from './flight.ts'

export function treeIndex(trees:readonly TreeCollider[]) {
  const cells=new Map<string,TreeCollider[]>()
  for(const tree of trees) {
    const r=Math.max(tree.trunkRadius,tree.crownRadius)+1
    for(let i=Math.floor((tree.x-r)/10);i<=Math.floor((tree.x+r)/10);i++) {
      for(let j=Math.floor((tree.z-r)/10);j<=Math.floor((tree.z+r)/10);j++) {
        const key=i+','+j
        if(!cells.has(key)) cells.set(key,[])
        cells.get(key)!.push(tree)
      }
    }
  }
  return (x:number,z:number)=>cells.get(Math.floor(x/10)+','+Math.floor(z/10)) ?? []
}

export function blocked(terrain:Terrain,p:Point) {
  return (terrain.treesNear?.(p.x,p.z,1) ?? terrain.trees ?? []).some(t=>
    Math.hypot(p.x-t.x,p.z-t.z)<t.trunkRadius+RADIUS)
}

// Sweep the step against vertical trunks so a thin tree can't be skipped.
// Canopies remove energy once per entry, even across many simulation ticks.
export function treeCollisions(terrain:Terrain) {
  const nearby=terrain.treesNear?.bind(terrain) ?? (terrain.trees && treeIndex(terrain.trees))
  const inside=new Set<TreeCollider>()
  return (old:Vector3,p:Vector3,v:Vector3) => {
    if(!nearby) return false
    const dx=p.x-old.x, dz=p.z-old.z, a=dx*dx+dz*dz
    for(const t of nearby(old.x,old.z,1)) {
      const x=old.x-t.x,z=old.z-t.z
      const top=t.baseY+t.height
      const r=t.trunkRadius+RADIUS
      const b=x*dx+z*dz,c=x*x+z*z-r*r
      const disc=b*b-a*c
      if(a>0 && b<0 && disc>=0) {
        const u=Math.max(0,(-b-Math.sqrt(disc))/a)
        const height=old.y+(p.y-old.y)*u
        if(u<=1 && height>=t.baseY && height<=top) {
          const nx=x+dx*u,nz=z+dz*u
          const d=Math.hypot(nx,nz) || 1
          const dot=(v.x*nx+v.z*nz)/(d*d)
          v.x=.64*(v.x-1.58*dot*nx)
          v.z=.64*(v.z-1.58*dot*nz)
          v.y*=.69
          p.x=t.x+nx/d*(r+.001)
          p.z=t.z+nz/d*(r+.001)
          return true
        }
      }
      const h=(t.height-t.crownBase)/2
      if(h>0 && t.crownRadius>0 && ((p.y-top+h)/h)**2+
          ((p.x-t.x)**2+(p.z-t.z)**2)/t.crownRadius**2 < 1) {
        if(!inside.has(t)) {
          inside.add(t)
          v.x*=.63
          v.z*=.63
          v.y*=.54
          return true
        }
      } else inside.delete(t)
    }
    return false
  }
}
