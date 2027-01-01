import type { SurfaceType, Terrain } from '../shared/index.ts'
import { TourTerrain } from '../gameplay/courseTerrain.ts'
import { stream } from '../gameplay/venues.ts'

const base:Record<SurfaceType,string>={
  tee:'#91b86b',rough:'#446339',green:'#a7cb78',fringe:'#62964b',
  fairway:'#77aa52',water:'#287684',sand:'#ecd9b1',out:'#203d32'
}

// One relief pass per hole / scale. The moving ball and targets stay in SVG.
// Screen light comes from top left, with all distances in world metres.
export function aerial(ctx:CanvasRenderingContext2D,field:Terrain,cx:number,cz:number,scale:number){
  const {width:w,height:h}=ctx.canvas
  const design=field instanceof TourTerrain?field.design:undefined
  const region=design?.club.region
  const colors={...base}
  if(design){
    const [fairway,rough,green]=design.club.grass
    Object.assign(colors,{fairway,rough,green,tee:green,fringe:fairway})
    if(region==='islands'){colors.water='#168a90';colors.sand='#f9eed6'}
    if(region==='marsh')colors.water='#35665e'
    if(design.form==='coast')colors.water='#205d78'
  }
  const palette=Object.fromEntries(Object.entries(colors).map(([k,v])=>[k,parseInt(v.slice(1),16)]))
  const image=ctx.createImageData(w,h)
  const elevation=new Float32Array(w*h)
  const cover=new Array<SurfaceType>(w*h)
  const left=cx-w/(2*scale),top=cz-h/(2*scale)
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
    const g=field.sample(left+i/scale,top+j/scale)
    elevation[k]=g.height
    cover[k]=g.surface
  }
  const r=stream(design?.seed??713)
  const step=Math.max(1,Math.round(scale*1.4))
  const dry=region==='links'||region==='meadow'||region==='desert'
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
    const x=left+i/scale,z=top+j/scale
    const s=cover[k]
    const a=i<step?k:k-step,b=i+step>=w?k:k+step
    const c=j<step?k:k-step*w,d=j+step>=h?k:k+step*w
    const slope=(elevation[b]-elevation[a]+elevation[d]-elevation[c])*(scale/(2*step))
    const grain=r()-.5
    const edge=cover[a]!==s||cover[b]!==s||cover[c]!==s||cover[d]!==s
    let light=1+Math.min(.31,Math.max(-.4,slope*.86)),detail=grain*9
    let color=palette[s]
    if(s==='rough'||s==='out'){
      const tuft=Math.sin(x*.166+Math.sin(z*.27))*Math.cos(z*.21+x*.053)
      detail+=grain*23+tuft*8+Math.sin(.092*x+.16*z+tuft)*5
      if(s==='out'){color=palette.rough;light*=.68}
      else if(edge&&[a,b,c,d].some(n=>cover[n]==='fairway'))color=palette.fringe
      else if(dry)light+=.06*Math.sin(.27*z+.41*x+tuft)
    }else if(s==='water'){
      const wave=Math.sin(z*4+Math.sin(x*.78)+Math.sin(x*.35+z))
      light=edge?1.32:1
      detail=wave*5+grain*10+Math.sin(z*.15+x*.08)*5
    }else if(s==='sand'){
      if(edge)light*=cover[a]!==s||cover[c]!==s?.72:.91
      detail+=grain*15
    }else{
      const pitch=s==='fairway'? .68:1.47
      const stripe=Math.sin((z*.85+x*.52)*pitch)
      detail+=stripe>0?6:-6
      if(s==='fringe'||s==='fairway'&&edge)light*=.86
      if(s==='green')light*=1.07
    }
    const p=k*4
    image.data[p]=(color>>16)*light+detail
    image.data[p+1]=(color>>8&255)*light+detail
    image.data[p+2]=(color&255)*light+detail
    image.data[p+3]=255
  }
  ctx.putImageData(image,0,0)
  const trees=field.trees??[]
  const pine=region==='boreal'||region==='alpine'||region==='forest'
  for(const shadow of [true,false])for(const t of trees){
    const x=(t.x-left)*scale,y=(t.z-top)*scale
    const radius=t.crownRadius*scale
    if(x< -32*scale||x>w+radius||y< -32*scale||y>h+radius)continue
    if(shadow){
      const length=t.height*scale*.4
      ctx.fillStyle='#0c251f61'
      ctx.beginPath();ctx.ellipse(x+length*.8,y+length*.8,length+radius,radius,.79,0,Math.PI*2);ctx.fill()
    }else{
      const shade=ctx.createRadialGradient(x-radius*.4,y-radius*.4,0,x,y,radius)
      shade.addColorStop(0,pine?'#70904c':dry?'#a9a45b':'#89a657')
      shade.addColorStop(.55,pine?'#325d38':dry?'#637238':'#467339')
      shade.addColorStop(1,'#193e2c')
      ctx.fillStyle=shade
      ctx.beginPath()
      for(let n=0;n<14;n++){
        const angle=n*Math.PI/7,span=radius*(.78+r()*.38)
        ctx.lineTo(x+Math.cos(angle)*span,y+Math.sin(angle)*span)
      }
      ctx.closePath();ctx.fill()
    }
  }
}
