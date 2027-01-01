import {TourTerrain} from '../gameplay/courseTerrain.ts'
import {tourDetails} from './tourDetails.ts'
import {garden} from './garden.ts'
import type {Hole,Point} from '../shared/index.ts'
import * as T from 'three'
import {atmosphere,land} from './land.ts'
import {shadows,grove,randomSource} from './grove.ts'
import {details} from './details.ts'
import type {cameraControls} from './controls.ts'
import type {Weather} from '../shared/index.ts'

import type { Layout } from '../world/generator.ts'
export function environment(scene:T.Scene,renderer:T.WebGLRenderer,layout?:Layout,hole?:Hole){
  const tour=hole?.terrain instanceof TourTerrain?hole.terrain:undefined
  const design=tour&&!tour.range?tour.design:undefined
  const azimuth=design?design.phase2:0
  const level=tour?.level??layout?.waterLevel??-1.65
  const {sun,fill,sky,uniforms}=atmosphere(scene)
  const {texture,cast}=shadows(tour?.end??layout?.end,tour)
  const trees=grove(scene,cast,layout,tour)
  if(tour&&hole)tourDetails(scene,tour,hole,cast)
  else details(scene,cast,layout)
  const lods:T.LOD[]=[]
  scene.traverse(o=>{
    if(o.name!=='surrounds')o.layers.enable(1)
    if(o instanceof T.LOD)lods.push(o)
    if(o instanceof T.InstancedMesh&&o.count<1000)o.castShadow=true
  })
  const updateGarden=hole&&garden(scene,hole,cast,trees)
  const turf=land(scene,texture,layout,tour)
  const mirror=new T.PerspectiveCamera()
  mirror.layers.set(1)
  const water=new T.WebGLRenderTarget(384,216)
  turf.mirrorMap.value=water.texture
  const random=randomSource(204)
  const rainPos=new Float32Array(900*6)
  for(let i=0;i<rainPos.length;i+=6){
    const x=random()*30-15,y=random()*18-9,z=random()*30-15
    rainPos.set([x,y,z,x+.028,y-.24,z],i)
  }
  const rain=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0xd4ebff,transparent:true,opacity:.31,depthWrite:false
  }))
  const drops=new T.BufferAttribute(rainPos,3)
  rain.geometry.setAttribute('position',drops)
  rain.frustumCulled=false
  scene.add(rain)
  scene.add(sun.target)
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:1,far:240})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.018
  sun.shadow.bias=-.00007
  sun.shadow.radius=1.8
  let q=-1,lastReflection=-10,lastShadow=-10
  const fog=scene.fog as T.FogExp2
  function draw(camera:T.PerspectiveCamera,prefs:ReturnType<typeof cameraControls>,weather:Weather,t:number,dt:number,map:number,ball:Point){
    if(q!==prefs.quality.selectedIndex){
      q=prefs.quality.selectedIndex
      renderer.setPixelRatio(Math.min(devicePixelRatio,[.75,1,1.35,2][q]))
      water.setSize(q===3?960:512,q===3?540:288)
      sun.castShadow=renderer.shadowMap.enabled=q>=2
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      sun.shadow.mapSize.setScalar(q===3?2048:1536)
      lastShadow=lastReflection=-10
      for(const lod of lods)lod.levels[1].distance=[40,62,84,116][q]
      scene.traverse(o=>{if(o instanceof T.Mesh)o.material.needsUpdate=true})
    }
    updateGarden?.(ball,q)
    const skyIndex=prefs.sky.selectedIndex
    const wet=skyIndex===3||skyIndex===0&&(weather.rain??0)>0
    const alpha=1-Math.exp(-dt*3)
    const cloud=uniforms.cloud.value=T.MathUtils.lerp(uniforms.cloud.value,wet?1:skyIndex===2?.83:0,alpha)
    const hour=uniforms.hour.value=T.MathUtils.lerp(uniforms.hour.value,prefs.light.selectedIndex-1,alpha)
    const strength=Math.abs(hour)
    uniforms.seconds.value=t
    trees.breeze.value=t*1.04
    trees.autumn.value=T.MathUtils.lerp(trees.autumn.value,prefs.fall.checked?1:0,alpha)
    trees.gust.value=.62+Math.min(2,Math.hypot(weather.wind.x,weather.wind.z)*.12)+(wet?.86:0)
    sun.intensity=(2.85+.08*Math.sin(t*.1))*(1-cloud*.84)
    sun.color.set(0xfff1d8).lerp(new T.Color(hour<0?0xffcf93:0xff995b),strength)
    fill.intensity=1.42+cloud*.87-strength*.13
    fill.color.set(0xdbeaff).lerp(new T.Color(0xbfd4eb),cloud)
    fog.color.set(0xc1d5de).lerp(new T.Color(0xffcda1),strength*.68).lerp(new T.Color(0x9aafbb),cloud)
    fog.density=((layout?.theme==='ridge'||design?.club.region==='alpine'||design?.club.region==='desert'?.0018:.00228)+.00155*cloud+.0004*strength)*(1-map*.93)
    for(const child of scene.children)if(child.name==="ridge")child.visible=map<.38
    for(const lod of lods)lod.levels[2].distance=map>.25?980:325
    const eye=camera.position
    const refresh=t-lastShadow>(q===3?.045:.09)
    if(refresh)sun.target.position.set(Math.round(eye.x),Math.round(Math.max(-3,eye.y-2)),Math.round(eye.z)-5)
    uniforms.sunDir.value.set(-67*Math.cos(azimuth)+hour*140,58-36*strength,
      -31+Math.sin(t*.014)*6+Math.sin(azimuth)*43).normalize()
    sun.position.copy(sun.target.position).addScaledVector(uniforms.sunDir.value,115)
    turf.clock.value=t
    sky.position.copy(eye)
    rain.visible=wet&&map<.2
    if(rain.visible){
      rain.position.copy(eye)
      const n=[180,360,600,900][q]*6
      rain.geometry.setDrawRange(0,n/3)
      for(let i=0;i<n;i+=6){
        rainPos[i+1]-=dt*13
        if(rainPos[i+1]<-9)rainPos[i+1]+=18
        rainPos[i+4]=rainPos[i+1]-.24
      }
      drops.needsUpdate=true
    }
    // Both ponds share the same water elevation. Reflect scenery only to
    // prevent recursion and keep the aiming graphics out of the reflection.
    const enabled=q>=2&&map<.3&&eye.y>level+.03&&(!tour||tour.ponds.length>0)
    turf.hasMirror.value=enabled?1:0
    if(enabled&&t-lastReflection>(q===3?.065:.17)){
      const dir=camera.getWorldDirection(new T.Vector3())
      dir.y*=-1
      mirror.position.copy(eye)
      mirror.position.y=2*level-eye.y
      mirror.up.set(0,1,0)
      mirror.lookAt(dir.add(mirror.position))
      mirror.aspect=camera.aspect
      mirror.fov=camera.fov+8
      mirror.far=1200
      mirror.updateProjectionMatrix()
      mirror.updateMatrixWorld()
      turf.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      sky.position.copy(mirror.position)
      renderer.setRenderTarget(water)
      renderer.render(scene,mirror)
      renderer.setRenderTarget(null)
      sky.position.copy(eye)
      lastReflection=t
    }
    if(q>=2&&refresh){
      renderer.shadowMap.needsUpdate=true
      lastShadow=t
    }
    renderer.render(scene,camera)
  }
  return {draw,dispose(){tour?.release();texture.dispose();turf.bladeMap.value.dispose();water.dispose();sun.shadow.dispose()}}
}
