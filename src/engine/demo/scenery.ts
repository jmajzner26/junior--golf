import * as T from 'three'
import { terrain, trees } from './fixture.ts'
import type { SurfaceType, Terrain } from '../../shared/index.ts'

function random(seed:number) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
function canvas(w:number,h:number) {
  const el = document.createElement('canvas')
  el.width=w
  el.height=h
  return el.getContext('2d')!
}
function map(ctx:CanvasRenderingContext2D) {
  const texture = new T.CanvasTexture(ctx.canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy=8
  return texture
}

// Wrap a painted panorama around the camera, keeping the mountains at infinity.
function panorama() {
  const r=random(48)
  const w=6144,h=2048
  const c=canvas(w,h)
  const gradient=c.createLinearGradient(0,450,0,1000)
  gradient.addColorStop(0,'#4287cb')
  gradient.addColorStop(.62,'#69b7ee')
  gradient.addColorStop(1,'#ffeac0')
  c.fillStyle=gradient
  c.fillRect(0,0,w,h)
  function polygon(color:string,...coords:number[]) {
    c.fillStyle=color
    c.beginPath()
    for(let i=0;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1])
    c.closePath()
    c.fill()
  }
  for(let i=0;i<64;i++) {
    const x=r()*w,y=540+r()*358, size=25+r()*80
    for(let j=0;j<17;j++) {
      const dx=(r()-.5)*size*3
      const height=size*(.13+r()*.5)*Math.max(.2,1-Math.abs(dx)/size/1.6)
      c.fillStyle='rgba(255,255,250,.39)'
      c.beginPath()
      c.ellipse(x+dx,y-height*.65,size*(.28+r()*.5),height,0,0,Math.PI*2)
      c.fill()
    }
  }
  for(let layer=0;layer<3;layer++) {
    const ridge = (x:number) => 846+layer*59+Math.sin(x*.017+layer)*34+Math.cos(x*.034+layer)*21+Math.cos(x*.062)*9+r()*15
    let y=ridge(0)
    for(let x=0;x<w;x+=16) {
      const y2 = ridge(x+16)
      const fill = ['#85a6bd','#65949e','#497f7a'][layer]
      const shade = ['#a7bec9','#74a2a5','#598c80'][layer]
      polygon(fill,x-1,y,x+17,y2,x+17,1220,x-1,1220)
      if(y2>y) polygon(shade,x,y,x+16,y2,x+50,Math.max(980,y2+60))
      if(!layer && y<851) {
        const edge = y+(851-y)*(.15+r()*.65)
        polygon(y2>y?'#fffbee':'#d1e1eb',x-1,y,x+16,y2,x+27,edge+9,x+12,edge-3,x+6,edge+4)
      }
      if(layer===2) for(let j=0;j<9;j++) {
        const a=x+j*2,b=y+(y2-y)*j/8
        polygon(fill,a-4,b+6,a,b-4-r()*13,a+4,b+6)
      }
      y=y2
    }
  }
  const sky = new T.Mesh(new T.CylinderGeometry(660,660,1382,128,1,true),
    new T.MeshBasicMaterial({map:map(c),side:T.BackSide,fog:false,depthWrite:false}))
  sky.renderOrder=-10
  return sky
}

const colors:Record<SurfaceType,number[]> = {
  tee:[105,169,65],fairway:[119,177,66],green:[145,199,87],rough:[74,138,58],
  fringe:[88,155,60],sand:[248,217,154],out:[70,133,54],water:[65,145,182]
}
export function groundTexture() {
  const w=1024,h=4096
  const ctx=canvas(w,h)
  const pixels=ctx.createImageData(w,h)
  const rand=random(2)
  for(let j=0;j<h;j++) {
    const z=440*j/h-420
    for(let i=0;i<w;i++) {
      const x=100*i/w-50
      const {surface,lie}=terrain.sample(x,z)
      const rgb=lie==='cartPath'?[174,167,142]:lie==='firstCut'?[93,149,63]
        :lie==='pineStraw'?[133,101,59]:lie==='deepRough'?[50,113,58]
        :lie==='wetSand'?[208,178,121]:colors[surface]
      const k=4*(w*j+i)
      const stripe=surface==='fairway'||surface==='tee'||surface==='green'
      const grain = (rand()-.5)*(stripe?7:22)+3*Math.sin(x*2+Math.sin(z*.9))
      const light = stripe ? ((Math.floor((z+x*.36)/(surface==='fairway'?8:2))&1)*12-6)
        : surface==='sand' ? (terrain.sample(x-.5,z-.55).surface==='sand'?0:-55)
        : 6*Math.sin(x*.7+z*.3)+4*Math.sin(z*.8)
      for(let ch=0;ch<3;ch++) pixels.data[k+ch]=rgb[ch]+grain+light
      pixels.data[k+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
  return ctx
}

export function scenery(scene:T.Scene,ground:Terrain) {
  const sky=panorama()
  scene.add(sky)
  const ctx=groundTexture()
  const r=random(98)
  const trunk=new T.CylinderGeometry(.55,1,1,6)
  const pine=new T.ConeGeometry(1,1,8)
  const crown=new T.DodecahedronGeometry(1,0)
  const groups = [trunk,pine,crown].map(g=>{
    const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({flatShading:true}),4000)
    mesh.count=0
    scene.add(mesh)
    return mesh
  })
  const o=new T.Object3D()
  function place(type:number,x:number,y:number,z:number,w:number,h:number,color:string) {
    o.position.set(x,y,z)
    o.scale.set(w,h,w)
    o.rotation.y=r()*6
    o.updateMatrix()
    const m=groups[type]
    m.setMatrixAt(m.count,o.matrix)
    m.setColorAt(m.count++,new T.Color(color).multiplyScalar(.72+r()*.5))
  }
  ctx.setTransform(ctx.canvas.width/100,0,0,ctx.canvas.height/440,ctx.canvas.width/2,ctx.canvas.height*420/440)
  for(let i=0;i<trees.length;i++) {
    const {x,z,height:h,evergreen,crownRadius:w}=trees[i]
    place(0,x,h*.27,z,h*.022,h*.55,'#70573a')
    if(evergreen) {
      for(let j=0;j<3;j++)
        place(1,x,h*(.41+j*.18),z,w*(1-j*.18),h*.47,['#165448','#22684a','#358253'][j])
    } else {
      const color = ['#558b35','#659738','#98ae39','#387638'][i%4]
      for(let j=0;j<6;j++) place(2,x+Math.cos(j*2)*w*.56,h*(.61+r()*.23),z+Math.sin(j*2)*w*.56,w*.82,w*.87,color)
    }
    ctx.fillStyle='rgba(13,55,42,.26)'
    ctx.beginPath()
    ctx.ellipse(x+h*.32,z+h*.18,h*.53,w,.48,0,Math.PI*2)
    ctx.fill()
  }
  const surface = ground===terrain ? new T.PlaneGeometry(100,440) : new T.PlaneGeometry(100,440,200,880)
  if(ground!==terrain) {
    const vertices=surface.getAttribute('position')
    for(let i=0;i<vertices.count;i++) {
      const x=vertices.getX(i),z=-200-vertices.getY(i)
      if(Math.abs(x)<17 && z< -365) vertices.setZ(i,ground.sample(x,z).height)
    }
  }
  const turf = new T.Mesh(surface,new T.MeshBasicMaterial({map:map(ctx)}))
  turf.rotation.x=-Math.PI/2
  turf.position.z=-200
  scene.add(turf)
  const base=new T.Mesh(new T.PlaneGeometry(1500,1500),new T.MeshBasicMaterial({color:0x4b843b}))
  base.rotation.x=-Math.PI/2
  base.position.y=-.5
  scene.add(base)
  // Fine grass detail remains legible near the ball while mipmaps soften it downrange.
  const detail=canvas(256,256)
  for(let i=0;i<12000;i++) {
    detail.fillStyle=r()>.5?'rgba(248,255,178,.34)':'rgba(12,51,19,.34)'
    detail.fillRect(r()*256,r()*256,1+r()*2,1+r()*4)
  }
  const noise=map(detail)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.repeat.set(60,264)
  const grain=new T.Mesh(turf.geometry,new T.MeshBasicMaterial({map:noise,transparent:true,opacity:.34,depthWrite:false}))
  grain.rotation.x=-Math.PI/2
  grain.position.set(0,.0002,-200)
  scene.add(grain)
  scene.add(new T.HemisphereLight(0xfff7e2,0xa0b99a,1.75))
  const sun=new T.DirectionalLight(0xfff5d2,2.3)
  sun.position.set(-60,80,-40)
  scene.add(sun)
  for(const x of [-2.25,2.25]) {
    const marker=new T.Mesh(new T.BoxGeometry(.20,.12,.22),new T.MeshStandardMaterial({color:0x134664}))
    marker.position.set(x*.83,.06,-.3)
    scene.add(marker)
  }
  return sky
}

