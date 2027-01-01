import * as T from 'three'
import type { Game } from '../engine/game.ts'
import { CUP, RADIUS } from '../physics/shot.ts'
import { distance } from '../shared/units.ts'
import { atmosphere,land } from './land.ts'
import { shadows,grove } from './grove.ts'
import { details } from './details.ts'

export function mountView(game: Game, host: HTMLElement, label: HTMLElement) {
  const scene = new T.Scene()
  const sky=atmosphere(scene)
  const {texture,cast}=shadows()
  grove(scene,cast)
  details(scene,cast)
  const clock=land(scene,texture)
  
  const camera = new T.PerspectiveCamera(49,1,.025,1200)
  const renderer = new T.WebGLRenderer({antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35))
  host.append(renderer.domElement)
  const {hole} = game.store.getState()
  const {x,z} = hole.pin
  const baseline = hole.terrain.sample(x,z).height

  function mesh(g:T.BufferGeometry,color:number) {
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    scene.add(m)
    return m
  }
  const cup=mesh(new T.CircleGeometry(CUP,48),0x14231d)
  cup.rotation.x=-Math.PI/2
  cup.position.set(x,baseline+.002,z)
  const rim=mesh(new T.RingGeometry(CUP,CUP+.006,48),0xf6f5eb)
  rim.rotation.copy(cup.rotation)
  rim.position.copy(cup.position)
  const target=mesh(new T.RingGeometry(.94,1,48),0xecff9a)
  target.rotation.copy(cup.rotation)
  target.position.set(x,baseline+.003,z)
  const flag = new T.Group()
  scene.add(flag)
  flag.position.set(x,baseline,z)
  for(let i=0;i<5;i++) {
    const segment=mesh(new T.CylinderGeometry(.012,.012,.46,8),i%2 ? 0xffffff : 0x202d2a)
    segment.material.fog=false
    segment.position.y=(i+.5)*.46
    flag.add(segment)
  }
  const cloth = mesh(new T.PlaneGeometry(.62,.38,12,1),0xf34328)
  cloth.material.fog=false
  cloth.position.set(.31,2.11,0)
  flag.add(cloth)
  const ball=new T.Mesh(new T.SphereGeometry(RADIUS,32,24),new T.MeshStandardMaterial({color:0xffffff,roughness:.45}))
  scene.add(ball)
  const shadow=mesh(new T.CircleGeometry(1,24),0x152f1c)
  shadow.material.transparent=true
  shadow.material.opacity=.57
  shadow.rotation.x=-Math.PI/2
  const guide=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0xffffff,dashSize:.09,gapSize:.07,transparent:true,opacity:.86}))
  const points=new T.BufferAttribute(new Float32Array(65*3),3)
  guide.geometry.setAttribute('position',points)
  guide.frustumCulled=false
  let previousGuide=''
  scene.add(guide)
  const trail = new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xe2ff68}))
  const coords=new T.BufferAttribute(new Float32Array(180*3),3)
  trail.geometry.setAttribute('position',coords)
  trail.frustumCulled=false
  scene.add(trail)
  const path:T.Vector3[]=[]
  const reset=game.on('shotStarted',()=>{path.length=0})
  const resize = new ResizeObserver(()=>{
    camera.aspect=host.clientWidth/Math.max(1,host.clientHeight)
    camera.updateProjectionMatrix()
    renderer.setSize(host.clientWidth,host.clientHeight)
  })
  resize.observe(host)
  const forward=new T.Vector3()
  const pin=new T.Vector3(x,baseline,z)
  const screen=new T.Vector3()
  const eye=new T.Vector3()
  let last=performance.now()
  function draw(now:number) {
    const dt=Math.min(.1,(now-last)/1000)
    last=now
    clock.value=now*.001
    game.advance(dt*1.5)
    const {shot,ball:b,phase}=game.store.getState()
    const p=b.position
    const moving=phase==='moving', done=phase==='complete'
    const left=distance(p,hole.pin)
    const near=left<14
    const zoom=1-T.MathUtils.smoothstep(left,14,25)
    forward.set(Math.sin(shot.bearing),0,-Math.cos(shot.bearing))
    const ground=hole.terrain.sample(p.x,p.z).height
    const height=Math.max(0,p.y-ground-RADIUS)
    const chase=moving ? Math.min(1,height/6) : 0
    const back=3.85-zoom*1.9+chase*9
    eye.set(p.x,ground+1.48-zoom*.23+height+chase*2,p.z).addScaledVector(forward,-back)
    camera.position.copy(eye)
    camera.lookAt(eye.clone().add(forward).add(new T.Vector3(0,-.157-.24*zoom-.26*chase,0)))
    sky.position.copy(camera.position)
    ball.position.copy(p)
    ball.scale.setScalar((2.12-.87*zoom)+chase*2.4)
    ball.position.y += RADIUS*(ball.scale.x-1)
    ball.visible=!done
    shadow.position.set(p.x+.008,ground+.003,p.z+.003)
    shadow.scale.setScalar(RADIUS*ball.scale.x*1.22)
    shadow.visible=!done
    target.visible=near && !done && left>1
    target.scale.setScalar(.11+.012*left)
    flag.visible=!near
    // Keep the distant pole and pennant visible without changing cup collision.
    const flagScale=Math.max(1,left/140)
    flag.scale.set(flagScale*1.8,flagScale,flagScale)
    flag.rotation.y=-shot.bearing
    const verts=cloth.geometry.getAttribute('position')
    for(let i=0;i<verts.count;i++) {
      const u=verts.getX(i)+.31
      verts.setZ(i,u*.15*Math.sin(now*.004-u*10))
    }
    verts.needsUpdate=true
    guide.visible=phase==='ready'
    const key=p.x+','+p.z+','+shot.bearing
    if(guide.visible&&previousGuide!==key){
      previousGuide=key
      const len=Math.max(.01,Math.min(near?left-.15:14,near?6:14))
      for(let i=0;i<=64;i++){
        const a=p.x+forward.x*(.09+len*i/64),b=p.z+forward.z*(.09+len*i/64)
        points.setXYZ(i,a,hole.terrain.sample(a,b).height+.012,b)
      }
      points.needsUpdate=true
      guide.computeLineDistances()
    }
    trail.visible=moving && !near
    if(trail.visible) {
      path.push(ball.position.clone())
      if(path.length>180) path.shift()
      path.forEach((v,i)=>coords.setXYZ(i,v.x,v.y,v.z))
      coords.needsUpdate=true
      trail.geometry.setDrawRange(0,path.length)
    }
    pin.y=baseline+(near?0:2.4*flagScale)
    screen.copy(pin).project(camera)
    label.hidden=moving || done || Math.abs(screen.x)>.87 || screen.z>1 || near
    const minTop=host.clientWidth<680?235:175
    label.style.left=(screen.x+1)*50+'%'
    label.style.top=Math.max(minTop,(1-screen.y)*.5*host.clientHeight-10)+'px'
    renderer.render(scene,camera)
  }
  renderer.setAnimationLoop(draw)
  return ()=>{
    renderer.setAnimationLoop(null)
    resize.disconnect()
    reset()
    scene.traverse(obj=>{
      if(obj instanceof T.Mesh || obj instanceof T.Line) {
        obj.geometry.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
        if(obj instanceof T.InstancedMesh) obj.dispose()
      }
    })
    texture.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
}

