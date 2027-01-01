import type { Game } from '../engine/game.ts'

// Keep a pin-centered read available even on a layup or a long par five.
// The top of the map follows the shot bearing, like the Sky camera.
export function greenMap(host:HTMLElement,game:Game){
  const {hole,course}=game.store.getState()
  const root=document.createElement('aside')
  root.className='green-read'
  root.hidden=true
  root.innerHTML='<strong>Green slope</strong><canvas width="400" height="400"></canvas><span>Arrows point downhill</span>'
  const ctx=root.querySelector('canvas')!.getContext('2d')!
  host.append(root)
  let samples:ReturnType<Game['greenGrid']>|undefined
  let previous=NaN
  let spacing=1,scale=1
  function update(visible:boolean,bearing:number){
    root.hidden=!visible||!!course.practiceRange||samples?.length===0
    if(root.hidden||previous===bearing)return
    previous=bearing
    const {pin}=hole
    if(!samples){
      samples=game.greenGrid(pin,32,.5).filter(p=>p.surface==='green')
      if(!samples.length){root.hidden=true;return}
      const radius=samples.reduce((max,p)=>Math.max(max,Math.hypot(p.x-pin.x,p.z-pin.z)),1)
      scale=192/(radius+.5)
      spacing=Math.max(1,Math.round(radius/2)/2)
    }
    ctx.clearRect(0,0,400,400)
    ctx.save()
    ctx.translate(200,200)
    ctx.rotate(-bearing)
    ctx.scale(scale,scale)
    for(const p of samples){
      const steep=Math.min(1,p.slopePercent/5)
      ctx.fillStyle='hsl('+(159-steep*109)+' 58% '+(66+steep*4)+'%)'
      ctx.fillRect(p.x-pin.x-.26,p.z-pin.z-.26,.52,.52)
    }
    const size=spacing*.32
    ctx.strokeStyle='#073436'
    ctx.lineCap='round'
    ctx.lineJoin='round'
    ctx.lineWidth=size*.29
    ctx.beginPath()
    for(const p of samples){
      const x=Math.round((p.x-pin.x)*2)/2,z=Math.round((p.z-pin.z)*2)/2
      if(x%spacing||z%spacing||(!x&&!z)||p.slopePercent<.1)continue
      const a=p.downhill.x*size,b=p.downhill.z*size
      const onGreen=(u:number,v:number)=>hole.terrain.sample(p.x+u,p.z+v).surface==='green'
      if(!onGreen(a,b)||!onGreen(-a,-b)||!onGreen(b,-a)||!onGreen(-b,a))continue
      ctx.moveTo(x-a,z-b)
      ctx.lineTo(x+a,z+b)
      ctx.moveTo(x+.16*a-.68*b,z+.16*b+.68*a)
      ctx.lineTo(x+a,z+b)
      ctx.lineTo(x+.16*a+.68*b,z+.16*b-.68*a)
    }
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(200,200,10,0,2*Math.PI)
    ctx.fillStyle='#ed3e31'
    ctx.fill()
    ctx.strokeStyle='white'
    ctx.lineWidth=4
    ctx.stroke()
  }
  return {update,dispose:()=>root.remove()}
}
