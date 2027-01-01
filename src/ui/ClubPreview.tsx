import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Item } from '../data/clubs.ts'
import type { GolfClub } from '../shared/index.ts'
import { clubModel, type ClubModel } from '../animations/clubs.ts'

// The playing mesh carries a local anchor for the detailed showroom engraving.
function engraving(model:ClubModel,item:Item) {
  const {anchor,width,height,dark}=model.label
  const canvas=document.createElement('canvas')
  canvas.width=640
  canvas.height=Math.round(640*height/width)
  const pen=canvas.getContext('2d')!
  pen.fillStyle=dark?'#edf6ff':'#121c28'
  pen.textAlign='center'
  pen.textBaseline='middle'
  const name=item.model.replace('TaylorMade ','').replace('Studio Style ','').replace('Super Select ','')
  pen.font='italic 800 '+Math.floor(canvas.height*.56)+'px Arial'
  pen.fillText(name,320,canvas.height*.65,610)
  pen.font='bold '+Math.floor(canvas.height*.23)+'px Arial'
  pen.fillText((item.brand+'   /   '+(item.hybrid?'4H':item.slot)).toUpperCase(),320,canvas.height*.2,560)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const decal=new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  anchor.add(decal)
}

function studio(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
  const scene=new T.Scene()
  const room=new RoomEnvironment()
  const generator=new T.PMREMGenerator(renderer)
  const reflections=generator.fromScene(room,.03)
  scene.environment=reflections.texture
  scene.environmentIntensity=.95
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.69
  room.dispose()
  generator.dispose()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,2)
  camera.position.z=.45
  const key=new T.DirectionalLight(0xfff6ea,1.85)
  key.position.set(-3,4,3)
  const edge=new T.DirectionalLight(0xb2d6ff,2.7)
  edge.position.set(4,2,-2)
  const pivot=new T.Group()
  scene.add(pivot,key,edge)
  let model:ClubModel|undefined,span=.16,home=0
  function render(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!model||!w||!h)return
    const unit=Math.max(span/w,span*.85/h)*.5
    camera.left=-(camera.right=w*unit)
    camera.bottom=-(camera.top=h*unit)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  function resize(){
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    render()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  function clear(){
    if(!model)return
    model.root.removeFromParent()
    const materials=new Set<T.MeshStandardMaterial|T.MeshBasicMaterial>()
    model.root.traverse(obj=>{
      if(obj instanceof T.Mesh){
        obj.geometry.dispose()
        materials.add(obj.material)
      }
    })
    materials.forEach(m=>{m.map?.dispose();m.dispose()})
    model=undefined
  }
  function pose(face=false){
    if(!model)return
    pivot.rotation.set(face?-model.loft:home,face?Math.PI:-.32,face?.03:-.13,'ZYX')
    render()
  }
  function select(club:GolfClub,item:Item){
    clear()
    model=clubModel(club)
    engraving(model,item)
    pivot.add(model.root)
    const {wood,putter,loft}=model
    const blade=putter&&model.label.anchor.position.z>20
    const scale=club.id==='D'?1:club.id==='4I'?.68:club.id==='5W'?.78:.84
    span=wood?.162*scale:putter?.16:.146
    home=wood?-1.17:putter?blade?-.25:1.14:-loft-.27
    model.root.position.set(0,wood?0:putter?.005:-.004,wood?-.049*scale:putter&&!blade?-.037:-.014)
    pose()
  }
  return {select,pose,turn(dx:number,dy:number){
    pivot.rotation.y+=dx*.013
    pivot.rotation.x+=dy*.013
    render()
  },dispose(){
    observer.disconnect()
    clear()
    reflections.dispose()
    renderer.dispose()
  }}
}

export function ClubPreview({club,item}:{club:GolfClub;item:Item}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const viewer=useRef<ReturnType<typeof studio>|undefined>(undefined)
  const [failed,fail]=useState(false)
  const point=useRef({x:0,y:0})
  useEffect(()=>{
    try{viewer.current=studio(canvas.current!)}
    catch{fail(true)}
    return ()=>{viewer.current?.dispose();viewer.current=undefined}
  },[])
  useEffect(()=>{viewer.current?.select(club,item)},[item,club.loft,club.length])
  if(failed)return <small>Enable WebGL 2 to inspect the 3D club.</small>
  return <div className="club-preview">
    <canvas ref={canvas} tabIndex={0} aria-label={item.brand+' '+item.model+' 3D preview. Drag or use arrow keys to rotate.'}
      onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId)
        point.current={x:e.clientX,y:e.clientY}
      }}
      onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return
        viewer.current?.turn(e.clientX-point.current.x,e.clientY-point.current.y)
        point.current={x:e.clientX,y:e.clientY}
      }}
      onKeyDown={e=>{
        const i=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key)
        if(i<0)return
        e.preventDefault()
        viewer.current?.turn([-24,24,0,0][i],[0,0,-24,24][i])
      }}/>
    <div><button onClick={()=>viewer.current?.pose()}>Design</button>
      <button onClick={()=>viewer.current?.pose(true)}>Face</button></div>
  </div>
}
