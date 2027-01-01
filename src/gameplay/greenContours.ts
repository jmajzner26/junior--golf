// The turf is fixed to the green center, independent of pin positions and tees.
// x is right, s is downrange. Heights, distances and transition widths are metres.
const {sin,cos,abs,max,min,PI}=Math
function ramp(t:number) {
  const u=max(0,min(1,t))
  return u*u*(3-2*u)
}

export function greenContours(course:number,hole:number,relief:number,featuredSide=0) {
  let state=Math.imul(course+47,73856093)^Math.imul(hole,19349663)
  const random=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  // A permutation of the compass on each 18. Keep both directions of
  // crossfall and a few nearly straight lines even on the easiest courses.
  const sector=(hole*[5,7,11,13][course%4]+course*7)%18
  const angle=(sector+random()*.7-.35)*PI/9
  const grade=.007+random()*.008
  const right=cos(angle)*grade, back=sin(angle)*grade
  const axis=PI*random()
  const c=cos(axis),d=sin(axis)
  const shape=(hole+Math.floor(random()*6))%6
  const scale=.19+.11*random()
  const fold=.004+random()*.004
  const side=random()<.5?-1:1
  const width=3.6+random()*1.9
  // Leave the cup locations on playable shelves, including alternate rounds.
  // The front and back cups on the featured courses sit farther apart.
  const start=featuredSide?max(4.3,abs(3.5*c*featuredSide-5*d)+1.25):5.45
  const steep=relief*(.017+random()*.05)
  const lift=steep*width/1.5
  return (x:number,s:number)=>{
    const u=x*c+s*d, v=s*c-x*d
    const a=u*scale,b=v*scale*.84
    let contour:number
    switch(shape){
      case 0: contour=2-cos(a)-cos(b);break // bowl
      case 1: contour=cos(a)+cos(b)-2;break // crown
      case 2: contour=cos(a)-cos(b);break // saddle
      case 3: contour=sin(a)*sin(b);break // crossing swales
      case 4: contour=cos(a+.45*sin(b))-1;break // winding spine
      default:contour=sin(a)*cos(b);break
    }
    const high=ramp((u-start)/width),low=ramp((-u-start)/width)
    const shelves=shape===0?high+low:shape===1?-high-low:
      shape===2?side*(high-low):shape===3?(high-low)*sin(b):side*high
    return x*right+s*back+contour*fold/scale+lift*shelves
  }
}
