import { mountSound } from '../../audio/sound.ts'
import * as T from 'three'
import type { Game } from '../game.ts'
import { CUP, RADIUS } from '../../physics/shot.ts'
import { distance } from '../../shared/units.ts'
import { scenery } from './scenery.ts'

export function mountView(game: Game, host: HTMLElement, label: HTMLElement) {
  const scene = new T.Scene()
  const {hole} = game.store.getState()
  const sky = scenery(scene,hole.terrain)
  scene.fog = new T.FogExp2(0xcce6d5,.0036)
  const camera = new T.PerspectiveCamera(49,1,.025,1200)
  const renderer = new T.WebGLRenderer({antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
  host.append(renderer.domElement)
  const {x,z} = hole.pin
  const baseline = hole.terrain.sample(x,z).height

  function mesh(g:T.BufferGeometry,color:number) {
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    scene.add(m)
    return m
  }
  const cup=mesh(new T.CircleGeometry(CUP,48),0x14231d)
  const grade=game.readGreen(hole.pin).gradient
  cup.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(-grade.x,1,-grade.z).normalize())
  cup.position.set(x,baseline+.002,z)
  const rim=mesh(new T.RingGeometry(CUP,CUP+.006,48),0xf6f5eb)
  rim.rotation.copy(cup.rotation)
  rim.position.copy(cup.position)
  const target=mesh(new T.RingGeometry(.89,1,48),0xecff9a)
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
  const guide = new T.Line(new T.BufferGeometry().setFromPoints([
    new T.Vector3(0,0,0), new T.Vector3(0,0,-1)
  ]), new T.LineDashedMaterial({color:0xffffff,dashSize:.09,gapSize:.07,transparent:true,opacity:.86}))
  guide.computeLineDistances()
  scene.add(guide)
  const radius=14,spacing=.5,columns=2*Math.floor(radius/spacing)+1
  const grid=game.greenGrid(hole.pin,radius,spacing)
  const points:T.Vector3[]=[]
  grid.forEach((g,i)=>{
    if(g.surface!=='green') return
    for(const j of [i+1,i+columns]) {
      const b=grid[j]
      if(b?.surface==='green' && distance(g,b)<.51) {
        points.push(new T.Vector3(g.x,g.y+.002,g.z),new T.Vector3(b.x,b.y+.002,b.z))
      }
    }
  })
  const lattice=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.23,depthWrite:false}))
  scene.add(lattice)
  // One flowing bead per metre on sloped greens, moving down the gradient.
  const samples=grid.filter((g,i)=>g.surface==='green' && g.slopePercent>.15 &&
    Math.floor(i/columns)%2===0 && i%columns%2===0)
  const dots=new T.BufferAttribute(new Float32Array(samples.length*3),3)
  const flow=new T.Points(new T.BufferGeometry().setAttribute('position',dots),
    new T.PointsMaterial({color:0xffffff,size:2.5*renderer.getPixelRatio(),sizeAttenuation:false,
      transparent:true,opacity:.82,depthWrite:false}))
  flow.frustumCulled=false
  scene.add(flow)
  const trail = new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xe2ff68}))
  const coords=new T.BufferAttribute(new Float32Array(180*3),3)
  trail.geometry.setAttribute('position',coords)
  trail.frustumCulled=false
  scene.add(trail)
  const path:T.Vector3[]=[]
  const stopSound=mountSound(undefined,game)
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
    const back=3.15-zoom*1.3+chase*9
    eye.set(p.x,ground+1.02+zoom*.23+height+chase*2,p.z).addScaledVector(forward,-back)
    camera.position.copy(eye)
    camera.lookAt(eye.clone().add(forward).add(new T.Vector3(0,-.108-.29*zoom-.26*chase,0)))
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
    const flagScale=Math.max(1,left/70)
    flag.scale.set(flagScale*1.8,flagScale,flagScale)
    flag.rotation.y=-shot.bearing
    const verts=cloth.geometry.getAttribute('position')
    for(let i=0;i<verts.count;i++) {
      const u=verts.getX(i)+.31
      verts.setZ(i,u*.15*Math.sin(now*.004-u*10))
    }
    verts.needsUpdate=true
    lattice.visible=game.store.getState().swing.shotType==='putt' && phase==='ready'
    flow.visible=lattice.visible && samples.length>0
    if(flow.visible) {
      samples.forEach((g,i)=>{
        const offset=((now*.0002*Math.min(5,g.slopePercent))%1-.5)*.85
        dots.setXYZ(i,g.x+offset*g.downhill.x,g.y+.008-offset*g.slopePercent/100,
          g.z+offset*g.downhill.z)
      })
      dots.needsUpdate=true
    }
    guide.visible=phase==='ready'
    guide.position.set(p.x,ground+.005,p.z).addScaledVector(forward,.09)
    guide.rotation.y=-shot.bearing
    const len=Math.max(.01,Math.min(near?left-.15:14,near?6:14))
    const ahead=hole.terrain.sample(p.x+forward.x*len,p.z+forward.z*len)
    guide.rotation.order='YXZ'
    guide.rotation.x=Math.atan2(ahead.height-ground,len)
    guide.scale.z=len
    guide.material.scale=len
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
    stopSound()
    resize.disconnect()
    reset()
    scene.traverse(obj=>{
      if(obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points) {
        obj.geometry.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
        if(obj instanceof T.InstancedMesh) obj.dispose()
      }
    })
    renderer.dispose()
    renderer.domElement.remove()
  }
}
