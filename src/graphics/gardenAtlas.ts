import * as T from 'three'
import { stream } from '../gameplay/venues.ts'
import { plant } from './planting.ts'

// Draw individual leaves and petals once, with a transparent gutter around
// each tile. The same atlas is used for every clump on the hole.
export function gardenAtlas(){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=512
  const ctx=canvas.getContext('2d')!
  const r=stream(41863)
  function oval(x:number,y:number,w:number,h:number,a:number,fill:string){
    ctx.fillStyle=fill
    ctx.beginPath()
    ctx.ellipse(x,y,w,h,a,0,Math.PI*2)
    ctx.fill()
  }
  function bloom(x:number,y:number,radius:number,petals:number,colours:string[]){
    const phase=r()*6
    for(let i=0;i<petals;i++){
      const a=phase+i*Math.PI*2/petals
      oval(x+Math.cos(a)*radius*.55,y+Math.sin(a)*radius*.45,
        radius*.6,radius*(petals>5?.22:.42),a,colours[Math.floor(r()*colours.length)])
    }
    oval(x,y,radius*.29,radius*.25,0,petals>5?'#f3a825':'#a5334a')
    oval(x+.4,y-.7,radius*.16,radius*.12,0,'#ffeda3')
  }
  const petals=[
    ['#ff5c98','#ff99c1','#db1b65','#f14289'],
    ['#ff5b47','#ed2045','#ff8b72','#df1834'],
    ['#fff9ed','#f4ddea','#fffdf4','#ffebf4']
  ]
  function shrub(tile:number){
    // Layer branch sprays and mottled shade from the bottom up.
    for(let i=0;i<125;i++){
      const v=1-i/125
      const x=128+(r()-.5)*187*Math.sqrt(1-(1-v)**2)
      const y=47+v*180+r()*14
      const rad=12+r()*16
      oval(x,y,rad*.93,rad*.86,0,'#163521')
      for(let j=0;j<52;j++){
        const a=j*2.4,d=Math.sqrt(r())*rad
        const u=Math.cos(a)*d,b=Math.sin(a)*d
        const light=18+r()*16-10*v-b*.35
        oval(x+u,y+b,3+r()*5,1.5+r()*1.5,a+.72,'hsl('+(94+r()*44)+',44%,'+light+'%)')
      }
      if(tile===plant.evergreen||r()<.27+v*.39)continue
      for(let j=0;j<9;j++){
        const a=j*2.4,d=r()*rad*.88
        bloom(x+Math.cos(a)*d,y+Math.sin(a)*d-5,3+r()*5,5,petals[tile])
      }
    }
  }
  function blade(x:number,tip:number,y:number,w:number,colour:string){
    ctx.fillStyle=colour
    ctx.beginPath()
    ctx.moveTo(x-w,255)
    ctx.quadraticCurveTo(x+(tip-x)*.25-w,y+22,tip,y)
    ctx.quadraticCurveTo(x+(tip-x)*.25+w,y+26,x+w,255)
    ctx.fill()
  }
  function meadow(tile:number){
    const grass=tile===plant.fescue
    for(let i=0;i<107;i++){
      const x=60+r()*136,u=(r()-.5)*112
      const y=74+r()*154+Math.abs(u)*.54
      const l=40+r()*52-(y-80)*.16
      blade(x,x+u,y,1+r()*1.45,grass?'hsl(61,15%,'+l+'%)':'hsl(88,46%,'+l*.59+'%)')
    }
    for(let i=0;i<(grass?27:17);i++){
      const x=54+r()*148,tip=x+r()*78-34
      const y=62+r()*128
      blade(x,tip,y,1.6,grass?'#e8dab0':'#849348')
      if(grass){
        for(let j=0;j<10;j++)oval(tip+(tip-x)*j*.045+r()*4-2,y-j*3,1,3.6,.25+r()*.4,'#ffedc8')
      }else if(tile===plant.lupine){
        for(let j=0;j<22;j++){
          const size=5.1-j*.15
          oval(tip+(j%2?1:-1)*size*.87,y-j*2.6,size,size*.72,j%2?-.5:.5,
            ['#6552c8','#b498ff','#8170ee','#d6beff'][Math.floor(r()*4)])
        }
      }else bloom(tip,y,5+5*r(),9,tile===plant.gold?['#ffcb34','#ff9d18','#ffe253']:petals[2])
    }
  }
  for(let i=0;i<8;i++){
    ctx.save()
    ctx.translate(i%4*256+6,Math.floor(i/4)*256+6)
    ctx.scale(.95,.95)
    ctx.beginPath()
    ctx.rect(0,0,256,256)
    ctx.clip()
    if(i<plant.fescue)shrub(i)
    else meadow(i)
    const shade=ctx.createLinearGradient(0,45,0,256)
    shade.addColorStop(0,'rgba(11,30,15,0)')
    shade.addColorStop(.62,'rgba(11,30,15,.13)')
    shade.addColorStop(1,'rgba(11,30,15,.66)')
    ctx.globalCompositeOperation='source-atop'
    ctx.fillStyle=shade
    ctx.fillRect(0,0,256,256)
    ctx.restore()
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
