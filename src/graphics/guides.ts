import * as T from 'three'
import type { Hole,Point } from '../shared/index.ts'
import type { Forecast } from './camera.ts'

export function guides(scene:T.Scene,hole:Hole){
  const sample=(x:number,z:number)=>hole.terrain.sample(x,z)
  const point=(x:number,z:number,h=.026)=>new T.Vector3(x,sample(x,z).height+h,z)
  const lines=(color:number,opacity:number)=>{
    const l=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
    scene.add(l)
    return l
  }
  const perimeter=lines(0xffe2a0,.96), grid=lines(0xc7faff,.36)
  const marker=new T.Mesh(new T.RingGeometry(.77,1,40),new T.MeshBasicMaterial({color:0xffd47c,side:T.DoubleSide,depthTest:false,transparent:true}))
  marker.renderOrder=5
  scene.add(marker)
  // Connect the engine's carry and finish estimates, projected onto the turf.
  const line=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({
    color:0xffffff,transparent:true,depthWrite:false,depthTest:false,fog:false
  }))
  const route=new T.BufferAttribute(new Float32Array(81*3),3)
  const travelled=new T.BufferAttribute(new Float32Array(route.count),1)
  line.geometry.setAttribute('position',route).setAttribute('lineDistance',travelled)
  line.frustumCulled=false
  line.renderOrder=3
  const finish=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
    color:0xffde8f,transparent:true,depthTest:false,depthWrite:false,fog:false
  }))
  finish.renderOrder=4
  scene.add(line,finish)
  function paint(plan:Forecast,ball:Point,end:Point){
    const pathPoint=(a:Point,b:Point,t:number)=>point(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,.12)
    let previous=point(ball.x,ball.z,.12),length=0
    for(let i=0;i<route.count;i++){
      const v=i<=64?pathPoint(ball,plan.aim,i/64):pathPoint(plan.aim,end,(i-64)/16)
      route.setXYZ(i,v.x,v.y,v.z)
      length+=v.distanceTo(previous)
      travelled.setX(i,length)
      previous=v
    }
    route.needsUpdate=travelled.needsUpdate=true
    finish.position.copy(point(end.x,end.z,.12))
    const pts:T.Vector3[]=[]
    for(let i=0;i<=120;i++){
      const a=i*Math.PI/60
      const p=plan.aim.clone().addScaledVector(plan.forward,plan.depth*(Math.sin(a)-.64))
        .addScaledVector(plan.side,plan.width*1.2*Math.cos(a))
      const v=point(p.x,p.z,.08)
      pts.push(v)
      if(i>0&&i<120)pts.push(v)
    }
    perimeter.geometry.dispose()
    perimeter.geometry=new T.BufferGeometry().setFromPoints(pts)
    marker.position.copy(plan.aim)
    marker.position.y+=.21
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
  function update(time:number,camera:T.PerspectiveCamera,aim:boolean,read:boolean,overview:boolean,sky:number){
    const fade=T.MathUtils.smoothstep(sky,.48,.98)
    const size=camera.position.distanceTo(marker.position)
    line.visible=aim&&fade>0
    finish.visible=line.visible&&Math.hypot(finish.position.x-marker.position.x,finish.position.z-marker.position.z)>size*.012
    if(line.visible){
      line.material.dashSize=size*.014
      line.material.gapSize=size*.009
      line.material.opacity=fade*.9
      finish.material.opacity=fade
      finish.quaternion.copy(camera.quaternion)
      finish.scale.setScalar(size*.006)
    }
    marker.visible=perimeter.visible=aim
    marker.quaternion.copy(camera.quaternion)
    marker.scale.setScalar(Math.max(.075*(1-fade),size*(.008+.005*fade)))
    perimeter.material.depthTest=!overview&&fade<.5
    perimeter.material.opacity=overview?.95:.75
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
