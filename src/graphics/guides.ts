import * as T from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import type { Hole } from '../shared/index.ts'
import type { Forecast } from './camera.ts'

export function guides(scene:T.Scene,hole:Hole){
  const sample=(x:number,z:number)=>hole.terrain.sample(x,z)
  const point=(x:number,z:number,h=.026)=>new T.Vector3(x,sample(x,z).height+h,z)
  const lines=(color:number,opacity:number)=>{
    const l=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
    scene.add(l)
    return l
  }
  const grid=lines(0xc7faff,.36)
  const arc=new Line2(new LineGeometry(),new LineMaterial({
    color:0x168aff,linewidth:3.5,transparent:true,opacity:.68,
    depthWrite:false,depthTest:false,fog:false
  }))
  arc.frustumCulled=false
  arc.renderOrder=3
  scene.add(arc)
  let hasArc=false
  function paint(plan:Forecast){
    hasArc=plan.arc.length>1
    if(!hasArc)return
    arc.geometry.dispose()
    arc.geometry=new LineGeometry().setPositions(plan.arc.flatMap(p=>p.toArray()))
  }
  const verts:T.Vector3[]=[]
  const slopes:{x:number,z:number,dx:number,dz:number,speed:number}[]=[]
  for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
    const x=hole.pin.x+i,z=hole.pin.z+j
    if(sample(x,z).surface!=='green')continue
    for(const [a,b] of [[1,0],[0,1]]){
      if(sample(x+a,z+b).surface==='green')verts.push(point(x,z,.012),point(x+a,z+b,.012))
    }
    const dx=sample(x-.5,z).height-sample(x+.5,z).height
    const dz=sample(x,z-.5).height-sample(x,z+.5).height
    const speed=Math.hypot(dx,dz)
    if(speed>.001)slopes.push({x,z,dx:dx/speed,dz:dz/speed,speed})
  }
  grid.geometry.setFromPoints(verts)
  const beads=new T.InstancedMesh(new T.SphereGeometry(.022,6,4),
    new T.MeshBasicMaterial({transparent:true,opacity:.86}),slopes.length)
  const matrix=new T.Matrix4()
  slopes.forEach(({speed},i)=>beads.setColorAt(i,new T.Color(0xa9faff).lerp(new T.Color(0xffac46),Math.min(1,speed/.04))))
  beads.frustumCulled=false
  scene.add(beads)
  const trace=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float fade; varying float alpha;
    void main(){alpha=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float alpha;
    void main(){gl_FragColor=vec4(1.,.82,.29,alpha);
    #include <colorspace_fragment>
    }`
  }))
  trace.frustumCulled=false
  scene.add(trace)
  const pos=new T.BufferAttribute(new Float32Array(128*6),3)
  const fade=new T.BufferAttribute(new Float32Array(128*2),1)
  const indices=[]
  for(let i=0;i<254;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3)
  trace.geometry.setAttribute('position',pos).setAttribute('fade',fade).setIndex(indices)
  const history:{v:T.Vector3,t:number}[]=[]
  function trail(t:number,ball:T.Vector3,air:boolean,camera:T.PerspectiveCamera){
    if(air)history.push({t,v:ball.clone()})
    while(history.length&&(history.length>128||t-history[0].t>.85))history.shift()
    trace.visible=history.length>1
    if(!trace.visible)return
    history.forEach(({t:born,v},i)=>{
      const life=Math.max(0,1-(t-born)/.85)
      const edge=history[Math.min(i+1,history.length-1)].v.clone().sub(history[Math.max(i-1,0)].v)
        .cross(camera.position.clone().sub(v)).normalize().multiplyScalar(life*v.distanceTo(camera.position)*.002)
      for(let j=0;j<2;j++){
        const k=j===0?1:-1
        pos.setXYZ(i*2+j,v.x+k*edge.x,v.y+k*edge.y,v.z+k*edge.z)
        fade.setX(i*2+j,.91*life*life)
      }
    })
    pos.needsUpdate=fade.needsUpdate=true
    trace.geometry.setDrawRange(0,(history.length-1)*6)
  }
  function update(time:number,aim:boolean,read:boolean){
    arc.visible=aim&&hasArc
    grid.visible=beads.visible=read
    if(read){
      slopes.forEach(({x,z,dx,dz,speed},i)=>{
        const phase=(time*(.17+speed*26)+i*.381)%1
        const u=phase-.5
        const p=point(x+dx*u,z+dz*u,.025)
        const scale=Math.sin(Math.PI*phase)*Math.min(1.4,.66+speed*17)
        beads.setMatrixAt(i,matrix.makeScale(scale,scale,scale).setPosition(p))
      })
      beads.instanceMatrix.needsUpdate=true
    }
  }
  return {paint,update,trail,reset:()=>{history.length=0}}
}
