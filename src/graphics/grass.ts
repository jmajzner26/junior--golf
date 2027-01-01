import * as T from 'three'
import type { Terrain } from '../shared/index.ts'
import { randomSource } from './grove.ts'

// One reusable draw for the tufts that are close enough to break the
// silhouette of the ground. Sample the lie once per clump, only at rest.
export function foregroundGrass(scene:T.Scene,terrain:Terrain){
  const rng=randomSource(550)
  const geo=new T.BufferGeometry(),pos=[],rgb=[],norm=[]
  for(let i=0;i<6;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a)
    const x=c*.45,z=s*.45,h=.54+rng()*.67
    pos.push(x-s*.09,-.12,z+c*.09,x+s*.09,-.12,z-c*.09,x*1.74,h,z*1.74)
    rgb.push(.61,.65,.57,.66,.69,.63,1.46,1.38,1.12)
    for(let j=0;j<3;j++)norm.push(c*.22,1,s*.22)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  const clock={value:0}
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.time=clock
    shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
      '#include <begin_vertex>',
      'float gust=sin(instanceMatrix[3].x*2.+instanceMatrix[3].z*1.3+time);',
      'transformed.x+=max(position.y,0.)*.17*gust;'
    ].join('\n'))
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;')
  }
  const mesh=new T.InstancedMesh(geo,mat,6400)
  mesh.receiveShadow=true
  mesh.visible=false
  scene.add(mesh)
  let lastX=Infinity,lastZ=Infinity,quality=-1
  const tuft=new T.Object3D(),color=new T.Color()
  return (x:number,z:number,ready:boolean,q:number,t:number)=>{
    clock.value=t*2.4
    mesh.visible=q>=2&&Math.hypot(x-lastX,z-lastZ)<9&&mesh.count>0
    if(!ready||q<2||(x===lastX&&z===lastZ&&q===quality))return
    lastX=x
    lastZ=z
    quality=q
    const rand=randomSource(Math.floor(x*419+z*617)+905)
    let count=0
    for(let i=0;i<(q===3?6400:3400);i++){
      const a=rand()*Math.PI*2,r=.14+4.1*rand()**.64
      const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r
      const g=terrain.sample(u,v)
      const lie=g.lie??g.surface
      const cut=lie==='tee'||lie==='fairway'
      const h=cut?.016:lie==='firstCut'?.036:lie==='rough'?.065:lie==='deepRough'?.096:0
      if(!h)continue
      const scale=h*(.63+rand()*.62)*(1-T.MathUtils.smoothstep(r,3,4.3))
      tuft.position.set(u,g.height,v)
      tuft.scale.set(Math.min(.055,scale*1.4),scale,Math.min(.055,scale*1.4))
      tuft.rotation.y=rand()*6.28
      tuft.updateMatrix()
      mesh.setMatrixAt(count,tuft.matrix)
      color.setHex(cut?0x749c52:0x618539).multiplyScalar(.71+rand()*.54)
      mesh.setColorAt(count++,color)
    }
    mesh.count=count
    mesh.visible=count>0
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    mesh.computeBoundingSphere()
  }
}
