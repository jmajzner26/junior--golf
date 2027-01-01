import { greenContours } from '../gameplay/greenContours.ts'
import { roughGround } from '../physics/surfaces.ts'
import type { Course, Terrain, SurfaceType } from '../shared/index.ts'
import { YARD } from '../shared/units.ts'

const contours=greenContours(200,1,.78)
export const length = 420 * YARD
export const center = (s:number) => 5*Math.sin(s/48)-3*Math.sin(s/27)
export const width = (s:number) => 17+2.7*Math.cos(s/21)+1.4*Math.sin(s/12)
export const pathX = (s:number) => 30+(3*Math.cos(s/29)+1.4*Math.sin(s/14))*Math.min(1,Math.max(0,24-s,s-91)/18)
export const bunkers = [
  [-17,78,6,12], [20,159,7,14], [-17,235,6,12],
  [14,267,5,11], [-13,length-10,5,7], [15,length+4,4,8]
]
const {sin,cos,hypot,abs,min,max}=Math
function smooth(a:number,b:number,t:number){
  const k=max(0,min(1,(t-a)/(b-a)))
  return k*k*(3-2*k)
}
function oval(x:number,y:number,w:number,h:number,seed:number){
  const u=x/w,v=y/h,a=Math.atan2(v,u)
  return w*(hypot(u,v)-1+.12*sin(3*a+seed)+.074*cos(5*a-seed)+.05*sin(2*a))
}

// Signed distances in metres. The two horizontal axes are x and downrange s = -z.
function node(x:number,s:number){
  const g=hypot(x*.99,(s-length)*.88)-12+.65*sin(x*.31+s*.2)
  const tee=max(abs(x)-4.7,abs(s)-4.2)
  const edge=abs(x-center(s))-width(s)
  const fair=max(edge,17-s+x*x*.035,s-length+6+x*x*.02)
  let sand=40
  for(const [a,b,w,h] of bunkers)
    if(abs(s-b)<h*2.5) sand=min(sand,oval(x-a,s-b,w,h,b))
  const lake=min(oval(x-30,s-58,18,28,1),oval(x+31,s-316,18,36,4))
  const path=abs(x-pathX(s))-1.25
  const hills=1.35*sin(s*.033)+.7*cos(s*.072+x*.09)+.45*sin(x*.23+s*.076)
  let y=hills+smooth(16,54,abs(x))*(4+2*sin(s*.072+x*.1)+1.7*cos(x*.21))
  if(g<13)y+=(2.8+contours(x,s-length)-y)*smooth(13,1,g)
  y+=(3.35-y)*smooth(9,0,tee)
  y+=(.22*Math.exp(-((sand-.4)**2)/.54)-.91*smooth(.3,-2.7,sand))*smooth(0,1.5,g)
  y+=(-1.65+.13*max(0,lake)-y)*smooth(10,0,lake)
  return [y,tee,fair,sand,g,lake,path]
}
export const half=56,start=-32,end=448,cols=half*4+1,stride=7
let grid:Float32Array|undefined
export function releaseBrook(){grid=undefined}
export const index=(x:number,s:number)=>((s-start)*2*cols+(x+half)*2)*stride
function ensure(){
  if(grid)return grid
  const data=new Float32Array(cols*((end-start)*2+1)*stride)
  for(let s=start;s<=end;s+=.5)
    for(let x=-half;x<=half;x+=.5)data.set(node(x,s),index(x,s))
  grid=data
  return data
}
export const vertex=(i:number,k:number)=>ensure()[i+k]

// Same diagonal and float32 vertices as the indexed mesh, including on slopes.
export function fields(x:number,s:number){
  const data=ensure()
  const u=(max(-half,min(half,x))+half)*2,v=(max(start,min(end,s))-start)*2
  const i=min(cols-2,Math.floor(u)),j=min((end-start)*2-1,Math.floor(v))
  const a=(j*cols+i)*stride,b=a+stride,c=a+cols*stride,d=c+stride
  const p=u-i,q=v-j
  return (k:number)=>p+q<=1
    ? data[a+k]*(1-p-q)+data[b+k]*p+data[c+k]*q
    : data[d+k]*(p+q-1)+data[b+k]*(1-q)+data[c+k]*(1-p)
}
// The deck tops are linear strips, joined to the banks at both ends.
export const crossings=[
  {x:30,from:24,to:91,halfWidth:1.65},
  {x:-36,from:268,to:364,halfWidth:1.1}
].map(({x,from,to,halfWidth})=>{
  let heights:number[]
  function calculate(){
    const a=fields(x,from)(0)+.09,b=fields(x,to)(0)+.09
    heights=Array.from({length:(to-from)*2+1},(_,i)=>{
      const t=i/((to-from)*2)
      return Math.max(fields(x,from+i/2)(0)+.08,a*(1-t)+b*t+1.15*Math.sin(Math.PI*t))
    })
  }
  function height(s:number){
    if(!heights)calculate()
    const t=(s-from)*2,i=Math.min(heights.length-2,Math.floor(t))
    return heights[i]+(heights[i+1]-heights[i])*(t-i)
  }
  return {x,from,to,halfWidth,height}
})
export const terrain:Terrain={
  sample(x,z){
    const s=-z,f=fields(x,s),height=f(0)
    for(const deck of crossings){
      if(s>=deck.from&&s<=deck.to&&abs(x-deck.x)<=deck.halfWidth&&deck.height(s)>=height)
        return {surface:'rough',height:deck.height(s),resistance:1.3}
    }
    const surface:SurfaceType=abs(x)>44||s< -15||s>length+30?'out':
      f(5)<0?'water':f(3)<0?'sand':f(4)<0?'green':f(4)<1?'fringe':
      f(1)<0?'tee':f(6)<0?'rough':f(2)<0?'fairway':'rough'
    if(surface==='rough'){
      if(f(6)<0)return {height,surface,lie:'cartPath',resistance:.95}
      const edge=f(2)
      return {...roughGround(height,x,z,edge,1.8,6),resistance:edge<1.8?2.1:edge>6?5.6:3.6}
    }
    return {height,surface}
  }
}
export const course:Course={id:'highland-brook',name:'Highland Brook',
  holes:[{id:'brook-1',number:1,par:4,length,tee:{x:0,z:0},pin:{x:0,z:-length},terrain}]}

