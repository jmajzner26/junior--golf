import * as T from 'three'
import type { Hole, Point } from '../shared/index.ts'
import type { Cast } from './grove.ts'
import { gardenAtlas } from './gardenAtlas.ts'
import { plant, plantingPlan } from './planting.ts'

// Inclined fans give shrubs volume in profile and from overhead. The
// narrower meadow fans bend from rooted stems in the vertex shader.
function clump(bush:boolean){
  const geo=new T.BufferGeometry()
  const vertices:number[]=[],uv:number[]=[],normals:number[]=[],indices:number[]=[]
  function fan(angle:number,base:number,top:number,height:number,width:number){
    const c=Math.cos(angle),s=Math.sin(angle),start=vertices.length/3
    for(const v of [0,1])for(const u of [0,1]){
      const d=v?top:base,w=(u-.5)*width
      vertices.push(w*c+d*s,v?height:-.19,d*c-w*s)
      normals.push(0,1,0)
      uv.push(u,v)
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3)
  }
  if(bush){
    for(let i=0;i<6;i++)fan(i*Math.PI/3,.37,-.08,.96+i%3*.045,.88)
    for(let i=0;i<3;i++)fan(i*Math.PI/3+.36,0,.14,1,1.03)
  }else{
    for(let i=0;i<3;i++)fan(i*Math.PI/3,0,i%2?.17:-.18,.86+i*.07,1)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setIndex(indices)
  return geo
}

export function garden(scene:T.Scene,hole:Hole,cast:Cast,wind:{breeze:{value:number},gust:{value:number}}){
  const plants=plantingPlan(hole)
  if(!plants.length)return
  const focus={value:new T.Vector2()}
  const reach={value:100}
  const material=new T.MeshLambertMaterial({map:gardenAtlas(),side:T.DoubleSide,alphaTest:.34,alphaToCoverage:true})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{breeze:wind.breeze,gust:wind.gust,focus,reach})
    shader.vertexShader=`
      uniform float breeze,gust,reach;
      uniform vec2 focus;
      attribute float tile;
    `+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv=(uv+vec2(mod(tile,4.),1.-floor(tile/4.)))*vec2(.25,.5);
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float grass=step(4.,tile);
      float range=reach*mix(2.,1.,grass);
      float farFade=1.-smoothstep(range*.72,range,distance(root,cameraPosition.xz));
      // Make room around a wayward ball and the camera behind the player.
      float clearance=smoothstep(2.8,4.8,min(distance(root,focus),distance(root,cameraPosition.xz)));
      float wave=sin(root.x*1.9+root.y*.71+breeze*1.8)+.35*sin(root.y*2.2+breeze*3.3);
      transformed.x+=wave*gust*mix(.013,.092,grass)*uv.y*uv.y;
      transformed*=farFade*clearance;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;')
  }
  const dummy=new T.Object3D(),colour=new T.Color()
  for(const bush of [false,true]){
    const items=plants.filter(p=>(p.tile<plant.fescue)===bush)
    if(!items.length)continue
    const geo=clump(bush)
    geo.setAttribute('tile',new T.InstancedBufferAttribute(new Float32Array(items.map(p=>p.tile)),1))
    const batch=new T.InstancedMesh(geo,material,items.length)
    batch.name=bush?'Flowering banks':'Wildflower meadow'
    batch.receiveShadow=true
    items.forEach((p,i)=>{
      dummy.position.set(p.x,p.y,p.z)
      dummy.rotation.y=p.rotation
      dummy.scale.set(p.width,p.height,p.width)
      dummy.updateMatrix()
      batch.setMatrixAt(i,dummy.matrix)
      batch.setColorAt(i,colour.setHex(p.tint).multiplyScalar(p.light))
      if(bush)cast(p.x,-p.z,p.width*.77,p.width*.69,.62)
      else if(i%4===0)cast(p.x,-p.z,p.width,p.width*.84,.32)
    })
    scene.add(batch)
  }
  return (ball:Point,quality:number)=>{
    focus.value.set(ball.x,ball.z)
    reach.value=50+quality*29
  }
}
