import * as T from 'three'
import { landscapes, stream, spine } from '../gameplay/venues.ts'
import type { TourTerrain } from '../gameplay/courseTerrain.ts'
import type { Hole } from '../shared/index.ts'
import type { Cast } from './grove.ts'

// Two continuous ridgelines beyond the course. Their profiles are tied to the
// host venue while the viewing direction changes with each hole.
export function tourDetails(scene:T.Scene,terrain:TourTerrain,hole:Hole,cast:Cast){
  const h=terrain.design,region=h.club.region
  const r=stream(h.seed+527)
  const [,rough,,,height]=landscapes[region]
  const desert=region==='desert',snow=region==='alpine'
  const coast=region==='links'||region==='islands'
  const mid=h.run*.5
  const angle=h.phase2
  const base=new T.Color(rough)
  for(const layer of [0,1]){
    const points:number[]=[],rgb:number[]=[],ix:number[]=[]
    const rand=stream(25743+h.club.id*489+layer*548)
    const jitter=Array.from({length:192},()=>rand())
    const rock=new T.Color(desert?0xba673e:snow?0x717e8a:0x496551)
    const top=new T.Color(desert?0xf0bc77:snow?0xf6fbff:0x82946a)
    for(let j=0;j<=192;j++){
      const a=j*Math.PI/96
      const f=Math.sin(6*a+angle)+.5*Math.cos(13*a+h.club.id)+.31*Math.sin(29*a+layer)
      const steep=desert?Math.min(1,Math.max(.28,.66+f*.71)):.63+f*.19
      const open=h.form==='coast'?1-T.MathUtils.smoothstep(Math.cos(a)*h.side,-.08,.37):1
      const peak=height*(.72+.32*layer)*(steep+jitter[j%192]*(desert?.024:.17))*open
      for(const t of [0,.24,.6,.79,.86,1]){
        const scale=.8+layer*.34+t*.3
        const x=Math.cos(a)*195*scale
        const z=Math.sin(a)*(mid+74)*scale-mid
        const y=t===0?-9:peak*t+(1-open)*(terrain.level-1)
        points.push(x,y,z)
        const color=base.clone().lerp(rock,Math.min(1,t*1.6)).lerp(top,
          snow?T.MathUtils.smoothstep(y,77,94)*T.MathUtils.smoothstep(t,.68,.92):desert&&t>.8?.7:t*.42)
        color.multiplyScalar(.7+jitter[j%192]*.36)
        rgb.push(color.r,color.g,color.b)
      }
      for(let n=0;n<5&&j<192;n++){
        const i=j*6+n
        ix.push(i,i+6,i+1,i+1,i+6,i+7)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setIndex(ix)
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
    m.name='ridge'
    scene.add(m)
  }

  // Extend the landscape past the out-of-bounds line for the aerial camera.
  const backdrop=new T.Mesh(new T.PlaneGeometry(1700,1700),
    new T.MeshBasicMaterial({color:h.form==='coast'?0x20536a:base.clone().multiplyScalar(.66)}))
  backdrop.name='surrounds'
  backdrop.rotation.x=-Math.PI/2
  backdrop.position.set(0,-38,-mid)
  scene.add(backdrop)
  if(!terrain.range&&h.form==='coast'){
    const sea=new T.Mesh(new T.PlaneGeometry(630,1400),new T.MeshLambertMaterial({color:0x226583}))
    sea.rotation.x=-Math.PI/2
    sea.position.set((terrain.half+314)*h.side,terrain.level-.08,-mid)
    scene.add(sea)
    // A headland beacon beyond the back boundary on exposed links holes.
    if(region==='links'&&h.par===3){
      const x=h.pin.x-h.side*41,z=-h.run-46
      const y=terrain.sample(x,z).height
      const band=(base:number,top:number,start:number,end:number,color:number)=>{
        const part=new T.Mesh(new T.CylinderGeometry(top,base,end-start,18),new T.MeshLambertMaterial({color}))
        part.position.set(x,y+(start+end)/2,z)
        scene.add(part)
      }
      band(4.6,3.5,-2,7,0xf4e8ca)
      band(3.5,3,7,12,0xb53523)
      band(3,2.4,12,18,0xf4e8ca)
      band(3.2,3.2,18,18.8,0x26383c)
      band(1.89,1.89,18.8,21.8,0x304e5a)
      band(2.7,.12,21.8,24,0xbc382b)
    }
  }
  const dummy=new T.Object3D()
  function batch(geo:T.BufferGeometry,items:Array<[number,number,number,number,number,number,number]>) {
    if(!items.length){geo.dispose();return}
    const material=new T.MeshLambertMaterial({flatShading:true})
    const mesh=new T.InstancedMesh(geo,material,items.length)
    items.forEach(([x,y,z,w,ht,d,color],i)=>{
      dummy.position.set(x,y,z)
      dummy.scale.set(w,ht,d)
      dummy.rotation.y=r()*Math.PI
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
      mesh.setColorAt(i,new T.Color(color))
    })
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  type Items=Parameters<typeof batch>[1]
  const stones:Items=[],grass:Items=[]
  for(let j=0;j<(h.run+20)*1.7;j++){
    const s=r()*(h.run+20)-8,x=spine(h,s/h.run)+(r()<.5?-1:1)*(h.width+3+r()*54)
    const g=terrain.sample(x,-s)
    if(g.surface!=='rough'||Math.hypot(x-h.pin.x,s-h.run)<25)continue
    if(r()<(desert?.5:snow?.32:.045)&&g.lie==='deepRough'){
      const w=.47+r()*(desert?2.9:1.3)
      stones.push([x,g.height-.18,-s,w,w*(.35+r()*.63),w*.89,desert?0xab6441:0x85817b])
      cast(x,-s,w*1.35,w*1.22,.61)
    }else{
      for(let n=0;n<12;n++){
        const a=x+r()*2-1,b=s+r()*2-1
        const ground=terrain.sample(a,-b)
        if(ground.surface==='rough')grass.push([a,ground.height+.082,-b,.065,.22+r()*.36,.055,
          desert||coast||region==='meadow'?(n%2?0xc19b55:0xd4b777):n%2?0x4d742f:0x87904d])
      }
    }
  }
  batch(new T.DodecahedronGeometry(1,0),stones)
  batch(new T.ConeGeometry(1,1,3),grass)
  const markers:Items=[]
  for(const sign of [-1,1]){
    const x=hole.tee.x+sign*2.55,z=hole.tee.z
    const paint=[0x184786,0xa92c31,0xddac4c,0x204531,0xe5e3ce][h.club.id%5]
    markers.push([x,terrain.sample(x,z).height+.09,z,.15,.14,.15,paint])
    cast(x,-z,.25,.2)
  }
  batch(new T.SphereGeometry(1,10,6),markers)
}

