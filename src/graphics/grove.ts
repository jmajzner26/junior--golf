import {canopy,foliageAtlas} from './foliage.ts'
import type { TourTerrain } from '../gameplay/courseTerrain.ts'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Layout} from '../world/generator.ts'
import {fields as brookFields,pathX as brookPath} from '../world/course.ts'

export function randomSource(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function shadows(end=448,tour?:TourTerrain){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=4096
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='black'
  ctx.fillRect(0,0,1024,4096)
  ctx.scale(1024/(tour?tour.half*2:112),4096/(end-(tour?.start??-32)))
  ctx.translate(tour?.half??56,-(tour?.start??-32))
  function cast(x:number,s:number,w:number,h:number,alpha=.85){
    ctx.save()
    ctx.translate(x,s)
    ctx.rotate(.42)
    ctx.scale(w,h)
    const fill=ctx.createRadialGradient(0,0,.15,0,0,1)
    fill.addColorStop(0,'rgba(255,255,255,'+alpha+')')
    fill.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=fill
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false
  return {texture,cast}
}
export type Cast=ReturnType<typeof shadows>['cast']

function tree(kind:number,low:boolean){
  const r=randomSource(537+kind),parts:T.BufferGeometry[]=[]
  if(kind<3)return canopy(kind,low,r)
  function part(g:T.BufferGeometry,x:number,y:number,z:number,color:number,tilt=0){
    if(g.index)g=g.toNonIndexed()
    const solid=new Float32Array(g.getAttribute('position').count*2)
    for(let i=0;i<solid.length;i+=2){solid[i]=.25;solid[i+1]=.75}
    g.setAttribute('uv',new T.BufferAttribute(solid,2))
    g.rotateZ(tilt).translate(x,y,z)
    const c=new T.Color(color),rgb=[]
    const pos=g.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      const light=.61+pos.getY(i)*.039+.12*sinHash(pos.getX(i),pos.getZ(i))
      rgb.push(c.r*light,c.g*light,c.b*light)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    parts.push(g)
  }
  function sinHash(a:number,b:number){return Math.sin(a*29+b*46)}
  if(kind===4){
    // Saguaro silhouettes replace the broadleaf canopy in arid terrain.
    const segments=low?5:10
    const stem=(x:number,bottom:number,top:number,radius:number)=>{
      part(new T.CylinderGeometry(radius*.85,radius,top-bottom,segments),x,(bottom+top)/2,0,0x537847)
      part(new T.SphereGeometry(radius*.85,segments,4),x,top,0,0x567f4b)
    }
    stem(0,0,11,.52)
    for(const side of [-1,1]){
      const y=side===1?4.1:6.4
      part(new T.CylinderGeometry(.34,.36,2.2,segments),side*.93,y,0,0x49693c,-side*1.28)
      stem(side*1.94,y+.21,y+3.12,.36)
    }
    return mergeGeometries(parts)
  }
  if(kind===3){
    // Tapered, sweeping leaflets along an arched palm frond.
    part(new T.CylinderGeometry(.15,.26,8,9,10),0,4,0,0x846543)
    for(let i=0;i<(low?9:15);i++){
      const angle=i*2.399,y=8+r()*.27,lift=1.1+(i%4)*.63
      const points:number[]=[]
      const ribs=low?12:30
      for(let j=0;j<ribs;j++){
        const t=j/ribs,u=t+1/ribs,width=(.54+r()*.22)*Math.sin(Math.PI*u)**.58
        const Y=(v:number)=>v*lift-3.1*v*v+.68*Math.sin(v*Math.PI)
        for(const side of [-1,1]){
          const x=3.9*t,b=3.9*u
          const droop=.15+width*.52,reach=width*.61
          points.push(x,Y(t),0,b,Y(u),0,b+reach,Y(u)-droop,side*width,
            x,Y(t),0,b+reach,Y(u)-droop,side*width,x+reach+.04,Y(t)-droop*.86,side*width*.92)
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(points,3))
      g.computeVertexNormals()
      part(g.rotateY(angle),0,y,0,i%2?0x43773a:0x659636)
    }
    return mergeGeometries(parts)
  }
  throw new Error('Unknown species')
}

export function grove(scene:T.Scene,cast:Cast,layout?:Layout,tour?:TourTerrain){
  const fields=layout?.fields??brookFields,pathX=layout?.pathX??brookPath
  const end=tour?.end??layout?.end??448,links=layout?.theme==='atlantic'
  const r=randomSource(tour?.design.seed??layout?.seed??829),dummy=new T.Object3D()
  const species=new Map<number,T.BufferGeometry[]>()
  const breeze={value:0},autumn={value:0},gust={value:1}
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,
    map:foliageAtlas(randomSource(579)),alphaTest:.38})
  leaves.shadowSide=T.DoubleSide
  leaves.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{breeze,autumn,gust})
    shader.vertexShader='uniform float breeze,gust; varying vec3 leafPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nleafPos=position; float wave=sin(breeze+instanceMatrix[3].x*.18+position.y*.23); transformed.x+=gust*wave*pow(max(0.,position.y)*.082,2.)*.13; transformed.z+=gust*.06*sin(breeze*1.7+position.x)*smoothstep(3.,10.,position.y);')
    shader.fragmentShader='uniform float autumn; varying vec3 leafPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 c=diffuseColor.rgb;
      float deciduous=smoothstep(1.5,3.4,c.g/max(.001,c.b))*smoothstep(.3,.62,c.r/max(.001,c.g));
      diffuseColor.rgb=mix(c,vec3(c.g*1.48,c.g*(.49+.21*sin(c.r*32.+c.g*5.)),c.b*.51),autumn*deciduous);
      float detail=sin(leafPos.x*3.2+leafPos.z*2.9)*sin(leafPos.y*2.5+leafPos.x*1.7);
      diffuseColor.rgb*=1.+.15*detail*(1.-smoothstep(28.,115.,length(vViewPosition)));`).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;')
  }
  const region=tour?.design.club.region
  const pine=region==='alpine'?.96:region==='boreal'?.84:region==='forest'?.56:region==='park'?.09:0
  const timber=tour?.trees.map(t=>({...t,scale:t.height/13,
    kind:region==='desert'?4:region==='islands'||region==='marsh'&&r()<.42?3:r()<pine?2:r()<.5?0:1}))
  for(let section=-1;section<Math.ceil(end/40);section++)for(const sign of [-1,1]){
    const batch:T.Matrix4[][]=[[],[],[],[],[]],tints:T.Color[][]=[[],[],[],[],[]]
    const local=(timber??layout?.trees)?.filter(t=>Math.floor(-t.z/40)===section&&Math.sign(t.x)===sign)
    for(let i=0;i<(local?.length??44);i++){
      const t=local?.[i]
      const x=t?.x??sign*(25+r()*62),s=t?-t.z:section*40+r()*40
      if(!t&&(Math.abs(pathX(s)-x)<4||fields(x,s)(5)<2||s>368&&x>0&&x<54||s>445||s< -30||s<25&&Math.abs(x)<33))continue
      const kind=t?.kind??Math.floor(r()*3),scale=t?.scale??.58+r()*.81
      const y=tour&&t?t.baseY:fields(x,s)(0)
      dummy.position.set(x,y-.35,-s)
      dummy.rotation.y=r()*6
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      batch[kind].push(dummy.matrix.clone())
      tints[kind].push(new T.Color().setRGB(.63+r()*.58,.71+r()*.43,.62+r()*.5))
      cast(x,s,2,1.3)
      for(let j=0;j<8;j++)cast(x+scale*(4+r()*6),s+scale*(1+r()*5),4.7*scale,3.5*scale,.56)
    }
    const lod=new T.LOD()
    lod.position.set(sign*47,4,-section*40-20)
    for(let level=0;level<2;level++){
      const group=new T.Group()
      batch.forEach((items,k)=>{
        if(!items.length)return
        if(!species.has(k))species.set(k,[tree(k,false),tree(k,true)])
        const m=new T.InstancedMesh(species.get(k)![level],leaves,items.length)
        m.position.copy(lod.position).negate()
        items.forEach((v,i)=>{m.setMatrixAt(i,v);m.setColorAt(i,tints[k][i])})
        group.add(m)
      })
      lod.addLevel(group,level?84:0,.12)
    }
    lod.addLevel(new T.Group(),325,.05)
    scene.add(lod)
  }
  if(tour)return {breeze,autumn,gust}
  // Additional low-detail planting beyond the palm course's playing
  // corridor. Keep the foreground palms exactly on the course tree data.
  if(layout?.theme==='palm'){
    const back=randomSource(layout.seed+561)
    const line=new T.InstancedMesh(tree(3,true),leaves,240)
    for(let i=0;i<line.count;i++){
      const flank=i<190
      const x=flank?(i%2?1:-1)*(58+back()*18):back()*110-55
      const s=flank?back()*end:end-2-back()*7
      dummy.position.set(x,fields(x,s)(0)-1,-s)
      dummy.rotation.set(0,back()*6,back()*.2-.1)
      dummy.scale.setScalar(.51+back()*.96)
      dummy.updateMatrix()
      line.setMatrixAt(i,dummy.matrix)
      line.setColorAt(i,new T.Color().setRGB(.58+back()*.3,.64+back()*.41,.8))
    }
    scene.add(line)
  }
  const bush=new T.MeshLambertMaterial({side:T.DoubleSide})
  bush.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{breeze,gust})
    shader.vertexShader='uniform float breeze,gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float sway=sin(breeze*2.+instanceMatrix[3].x*1.7+instanceMatrix[3].z*.54);
      transformed.x+=gust*.064*sway*smoothstep(-.5,.55,position.y);`)
  }
  const batches=[canopy(0,true,randomSource(276)).translate(0,-7,0).scale(.2,.19,.2),new T.ConeGeometry(.024,1,3),new T.IcosahedronGeometry(.044,0)]
  for(let block=0;block<Math.ceil((end-24)/42);block++){
    const mats:T.Matrix4[][]=[[],[],[]],colors:T.Color[][]=[[],[],[]]
    for(let i=0;i<(links?770:350);i++){
      const s=block*42+r()*42-8,x=(r()<.5?-1:1)*(6+r()*30),f=fields(x,s)
      if(f(2)<2||f(3)<.4||f(4)<2||f(5)<.2||f(6)<.5||f(1)<1)continue
      const shrub=!links&&i%7===0&&Math.abs(x)>23
      const bloom=r()<.18
      for(let j=0;j<(shrub?5:12);j++){
        const a=x+r()-.5,b=s+r()-.5,y=fields(a,b)(0)
        dummy.position.set(a,y+(shrub?.35:.085),-b)
        dummy.rotation.set(r()*.55,r()*6,r()-.5)
        if(shrub)dummy.scale.set(.56+r()*.61,.45+r()*.61,.73)
        else dummy.scale.set(1,(links?.35:.18)+r()*.21,1)
        dummy.updateMatrix()
        const k=shrub?0:1
        mats[k].push(dummy.matrix.clone())
        colors[k].push(new T.Color(shrub?0xd4ebba:links?0xd2b160:0x889848).multiplyScalar(.6+r()*.6))
        if(bloom&&!shrub&&j<4){
          dummy.position.y+=dummy.scale.y*.45
          dummy.scale.set(1,.6,1)
          dummy.updateMatrix()
          mats[2].push(dummy.matrix.clone())
          colors[2].push(new T.Color(i%2?0xffce56:0xfff7de))
        }
      }
      if(shrub)cast(x,s,2,1.3)
    }
    mats.forEach((items,k)=>{
      const m=new T.InstancedMesh(batches[k],k===0?leaves:bush,items.length)
      items.forEach((v,i)=>{m.setMatrixAt(i,v);m.setColorAt(i,colors[k][i])})

      scene.add(m)
    })
  }
  return {breeze,autumn,gust}
}
