import type { TourTerrain } from '../gameplay/courseTerrain.ts'
import * as T from 'three'
import type {Layout} from '../world/generator.ts'
import {half,start,end as brookEnd,cols,index,vertex as brookVertex} from '../world/course.ts'

// Mipmapped, seamless cut grass. The two channels carry separate fibre
// lengths for short turf and rough. Wrapped strokes keep the seams invisible.
function grassTexture(){
  const n=256,data=new Uint8Array(n*n*4)
  let seed=79271
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<data.length;i+=4){
    data[i]=data[i+1]=rand()*255
    data[i+2]=rand()*255
    data[i+3]=255
  }
  for(let j=0;j<23000;j++){
    const x=rand()*n,y=rand()*n,dx=rand()-.5,l=3+rand()*7,b=rand()*190
    for(let k=0;k<l;k++){
      const i=(((x+k*dx)&255)+n*((y+k)&255))*4
      data[i+1]=b+64*k/l
      if(k<3)data[i]=b+32*k
    }
  }
  const texture=new T.DataTexture(data,n,n)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.anisotropy=4
  texture.needsUpdate=true
  return texture
}

const noise=`
float hash(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float fb(vec2 p){
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`
const vary=`varying vec4 cuts;
varying vec2 bank;
varying vec2 atXZ;
`
const paint=`
vec2 p=atXZ;
vec3 fibre=texture2D(bladeMap,p*.63).rgb-.5;
vec3 tuft=texture2D(bladeMap,mat2(.24,.16,-.16,.24)*p).rgb-.5;
float grain=fibre.b*.74+tuft.b*.36;
float closeCut=min(cuts.x,min(cuts.y-1.8,cuts.w-1.));
float longGrass=smoothstep(-.12,.15,closeCut);
float blade=mix(fibre.r*.65+tuft.r*.27,fibre.g+tuft.g*.57,longGrass);
float mottle=fb(p*.48+fb(p*.14)*4.)-.5;
float flecks=fb(p*.19)*.5+fb(p*1.62)*.3+fb(p*10.)*.2-.5;
float softness=.028+min(.55,length(fwidth(p))*.6);
float shift=flecks*.13;
float stripe=tanh(4.*sin((p.y+.32*p.x)*.72))*(1.-smoothstep(.3,3.,fwidth(p.y)));
vec3 turf=mix(vec3(.057,.142,.029),vec3(.102,.211,.043),(1.-smoothstep(3.,7.,cuts.y+flecks)));
turf=mix(turf,roughTint,smoothstep(1.8,7.,cuts.y)*.78);
turf*=1.+flecks*.64+grain*.22;
turf=mix(turf,vec3(.12,.255,.057),1.-smoothstep(1.74,1.86,cuts.y+shift));
turf=mix(turf,vec3(.157,.311,.083)*(1.+stripe*.096),1.-smoothstep(-softness,softness,cuts.y+shift));
turf=mix(turf,vec3(.153,.306,.086)*(1.+.087*tanh(4.*sin(p.x*2.27+.34*p.y))-.13*smoothstep(-.24,0.,cuts.x)),1.-smoothstep(-softness,softness,cuts.x));
turf=mix(turf,vec3(.116,.253,.059),1.-smoothstep(.96,1.04,cuts.w));
turf=mix(turf,vec3(.221,.385,.118)*(1.+.03*stripe),1.-smoothstep(-softness,softness,cuts.w));
turf*=vec3(.865,1.,1.075)*(1.+flecks*.32+mottle*.18+grain*.19+blade*.67);
turf*=1.-.095*exp(-abs(closeCut)*5.);
turf+=vec3(.017,.026,.012)*smoothstep(.17,.6,blade)*(1.+longGrass);
turf=mix(turf,vec3(.35,.309,.237)*(1.+grain*.37),1.-smoothstep(-.05,.05,bank.y+shift));
turf*=.73+.27*smoothstep(0.,.36,abs(cuts.z));
vec3 sand=sandTint*(.95+.42*grain+.14*flecks+.056*sin(52.*cuts.z+flecks*2.)*(1.-smoothstep(.015,.085,fwidth(cuts.z))));
turf=mix(turf,sand*(.71+.29*smoothstep(.0,.65,-cuts.z)),1.-smoothstep(-softness,softness,cuts.z+shift*.3));
turf=mix(turf,vec3(.25,.22,.096),1.-smoothstep(.0,.55,bank.x+shift));
float mask=1.-smoothstep(-softness,softness,bank.x);
vec3 pond=vec3(0.);
if(mask>0.){
  float wave=fb(p*vec2(.57,3.1)+vec2(clock*.34,clock*.47));
  float ripple=fb(p*vec2(1.3,11.)+vec2(-clock*.3,clock*.84)+wave);
  vec3 world=vec3(p.x,waterLevel,-p.y);
  float angle=abs(normalize(cameraPosition-world).y);
  float reflection=pow(1.-angle,3.);
  vec3 deep=vec3(.017,.119,.128)*(.61+.32*wave);
  pond=mix(deep,vec3(.245,.491,.64),reflection*.55+ripple*.08);
  if(hasMirror>.5){
    vec4 uvh=mirrorVP*vec4(world,1.);
    vec2 st=uvh.xy/uvh.w*.5+.5;
    st+=vec2(.008,.029)*(wave-.5)+vec2(.002,.012)*(ripple-.5);
    if(uvh.w>0.&&all(greaterThan(st,vec2(.0)))&&all(lessThan(st,vec2(1.))))
      pond=mix(pond,texture2D(mirrorMap,st).rgb,.17+reflection*.68);
  }
  pond+=vec3(.095,.13,.14)*smoothstep(.75,.99,ripple)*wave;
  pond=mix(pond,deep*1.9,.32*(1.-smoothstep(0.,1.6,-bank.x)));
}
float shade=texture2D(shadeMap,(p+vec2(56.,32.))/vec2(112.,courseDepth)).r;
float border=smoothstep(45.,56.,abs(p.x));
diffuseColor.rgb=mix(turf*(1.-shade*.53),roughTint,border);
`

export function land(scene:T.Scene,shadeMap:T.Texture,layout?:Layout,tour?:TourTerrain){
  const end=layout?.end??brookEnd,vertex=layout?.vertex??brookVertex
  const links=layout?.theme==='atlantic',palm=layout?.theme==='palm'
  const clock={value:0},bladeMap={value:grassTexture()}
  const mirrorMap={value:null as T.Texture|null},mirrorVP={value:new T.Matrix4()},hasMirror={value:0}
  const mat=new T.MeshLambertMaterial()
  let turfShader=paint.replace('45.,56.','142.,215.').replace('shade*.53','shade*.53*(1.-smoothstep(53.,56.,abs(p.x)))')
  if(tour){
    const h=tour.design
    const [short,rough,green]=h.club.grass
    const color=(hex:string,light=1)=>'vec3('+new T.Color(hex).multiplyScalar(light).toArray().map(v=>v.toFixed(4)).join(',')+')'
    const tint=.84+.28*((h.club.id*11)%17)/16
    const mow=h.club.id%4
    const stripe=mow===0?'p.y*.76+p.x*.38':mow===1?'p.x*.53-p.y*.31':
      mow===2?'p.y*.67+sin(p.x*.065)*2.4':'p.x*.49'
    const water=h.club.region==='islands'?'vec3(.012,.36,.39)':h.club.region==='links'?
      'vec3(.021,.16,.28)':h.club.region==='marsh'?'vec3(.03,.126,.086)':'vec3(.016,.122,.19)'
    turfShader=paint.replace('vec3(.057,.142,.029)',color(rough,tint))
      .replace('vec3(.102,.211,.043)',color(rough,tint*1.35))
      .replace('vec3(.12,.255,.057)',color(short,tint*.77))
      .replace('vec3(.157,.311,.083)',color(short,tint))
      .replace('vec3(.153,.306,.086)',color(short,tint*1.03))
      .replace('vec3(.221,.385,.118)',color(green))
      .replace('45.,56.','125.,148.')
      .replace('(p+vec2(56.,32.))/vec2(112.,courseDepth)','(p+vec2(148.,48.))/vec2(296.,'+(tour.end-tour.start)+'.)')
      .replace('(p.y+.32*p.x)*.72',stripe)
      .replace('stripe*.096',mow===1?'(stripe+tanh(4.*sin(p.x*.31+p.y*.53)))*.063':'stripe*.12')
      .replace('vec3(.017,.119,.128)',water)
      .replace('vec3(.116,.253,.059)',color(short,.79))
      .replace('reflection*.68','reflection*.59')
      .replace('vec3(.245,.491,.64)','vec3(.15,.41,.56)')
      .replace('roughTint,border','roughTint,border*smoothstep(0.,4.,bank.x)')
  }
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{clock,mirrorMap,mirrorVP,hasMirror,bladeMap})
    Object.assign(shader.uniforms,{
      waterLevel:{value:tour?.level??layout?.waterLevel??-1.65},courseDepth:{value:end-start},
      roughTint:{value:new T.Color(tour?tour.design.club.grass[1]:links?0xad994f:palm?0x639047:0x496928)},
      sandTint:{value:palm||tour?.design.club.region==='islands'?new T.Color(0xfff6e4):new T.Color(.77,.621,.39)}
    })
    shader.uniforms.shadeMap={value:shadeMap}
    shader.vertexShader=vary+'attribute vec4 field; attribute vec2 bounds;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncuts=field; bank=bounds; atXZ=vec2(position.x,-position.z);')
    // Fade to the baked canopy shade before the moving shadow atlas
    // ends, especially when the flight camera rises above a bunker.
    const lighting=T.ShaderChunk.lights_fragment_begin.replace(
      'directionalLightShadow.shadowIntensity',
      'directionalLightShadow.shadowIntensity*(1.-smoothstep(.29,.49,length(vDirectionalShadowCoord[ i ].xy-.5)))')
    shader.fragmentShader=vary+noise+'uniform vec3 sandTint,roughTint; uniform float waterLevel,courseDepth; uniform mat4 mirrorVP; uniform sampler2D mirrorMap; uniform float hasMirror; uniform float clock; uniform sampler2D shadeMap,bladeMap;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',turfShader).replace('#include <lights_fragment_begin>',lighting).replace('#include <opaque_fragment>',
        'outgoingLight=mix(outgoingLight,pond,mask);\n#include <opaque_fragment>')
  }
  // Share edge normals between chunks, so culling cannot leave a lighting seam.
  const first=tour?.start??start,last=tour?.end??end,edge=tour?.half??half
  // Extend only the decorative skirt. The original indexed grid and its
  // face diagonals up to the playable boundary are unchanged.
  const skirt=[1,3,6,10,15,21,28,36,45,55,66,78,91,105,120,136,153,170]
  const xs=[...skirt.map(d=>-half-d).reverse(),
    ...Array.from({length:cols},(_,i)=>-half+i*.5),...skirt.map(d=>half+d)]
  const step=tour?1:.5,stride=tour?.cols??xs.length
  function outside(x:number,s:number){
    const d=Math.max(0,Math.abs(x)-half)
    const swell=Math.sin(x*.164+s*.077)*1.6+Math.cos(s*.158-x*.111)*1.2
    const blend=T.MathUtils.smoothstep(d,0,41)
    const slope=links?layout!.waterLevel-11:layout?.theme==='ridge'?42:palm?2:9
    return vertex(index(T.MathUtils.clamp(x,-half,half),s),0)
      +swell*blend+slope*T.MathUtils.smoothstep(d,29,155)
  }
  for(let s0=first;s0<last;s0+=32){
    const pos=[],norm=[],cuts=[],bank=[],tri=[]
    if(tour){
      for(let s=s0;s<=Math.min(s0+32,last);s++){
        const row=tour.vertices(s),prev=tour.vertices(Math.max(first,s-1)),next=tour.vertices(Math.min(last,s+1))
        for(let j=0;j<stride;j++){
          const k=j*7,i=pos.length/3
          pos.push(j-edge,row[k],-s)
          const dx=row[Math.max(0,k-7)]-row[Math.min(row.length-7,k+7)],dz=next[k]-prev[k]
          const length=Math.hypot(dx,2,dz)
          norm.push(dx/length,2/length,dz/length)
          cuts.push(row[k+1],row[k+2],row[k+3],row[k+4])
          bank.push(row[k+5],row[k+6])
          if(j+1<stride&&s<Math.min(s0+32,last))tri.push(i,i+1,i+stride,i+stride,i+1,i+stride+1)
        }
      }
    }else for(let s=s0;s<=s0+32;s+=step) for(const x of xs){
      const i=pos.length/3
      if(x<xs[xs.length-1]&&s<s0+32)tri.push(i,i+1,i+stride,i+stride,i+1,i+stride+1)
      if(Math.abs(x)>half){
        pos.push(x,outside(x,s),-s)
        const n=new T.Vector3(outside(x-.5,s)-outside(x+.5,s),1,
          outside(x,Math.min(end,s+.5))-outside(x,Math.max(start,s-.5))).normalize()
        norm.push(n.x,n.y,n.z)
        cuts.push(40,40,40,40)
        bank.push(40,40)
        continue
      }
      const k=index(x,s)
      pos.push(x,vertex(k,0),-s)
      const h=(a:number,b:number)=>vertex(index(a,b),0)
      const n=new T.Vector3(h(Math.max(-half,x-.5),s)-h(Math.min(half,x+.5),s),1,
        h(x,Math.min(end,s+.5))-h(x,Math.max(start,s-.5))).normalize()
      norm.push(n.x,n.y,n.z)
      cuts.push(vertex(k,1),vertex(k,2),vertex(k,3),vertex(k,4))
      bank.push(vertex(k,5),vertex(k,6))
    }
    const geo=new T.BufferGeometry()
    for(const [key,arr,size] of [['position',pos,3],['normal',norm,3],['field',cuts,4],['bounds',bank,2]] as const)
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    geo.setIndex(tri)
    const tile=new T.Mesh(geo,mat)
    tile.receiveShadow=true
    scene.add(tile)
  }
  return {clock,bladeMap,mirrorMap,mirrorVP,hasMirror}
}

export function atmosphere(scene:T.Scene){
  scene.fog=new T.FogExp2(0xc1d5de,.0031)
  const fill=new T.HemisphereLight(0xfff9ed,0xa6b684,1.85)
  scene.add(fill)
  const uniforms={cloud:{value:0},hour:{value:0},seconds:{value:0},sunDir:{value:new T.Vector3()}}
  const sun=new T.DirectionalLight(0xffefd3,1.93)
  sun.position.set(-55,64,27)
  scene.add(sun)
  const sky=new T.Mesh(new T.SphereGeometry(880,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 dir;
    void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noise+'uniform float cloud,hour,seconds; uniform vec3 sunDir;'+`varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      vec2 p=d.xz/max(.045,d.y+.056)*1.52+vec2(seconds*.006,0.);
      mat2 turn=mat2(1.72,1.23,-1.23,1.72);
      float body=.56*fb(p)+.26*fb(turn*p)+.12*fb(turn*turn*p)+.06*fb(p*10.5);
      float clouds=body+.026*(fb(p*23.)-.5);
      float elevation=max(d.y,0.);
      vec3 sky=mix(vec3(.78,.88,.97),vec3(.039,.242,.58),1.-exp(-elevation*4.2));
      float facing=max(0.,dot(d,sunDir));
      float warm=abs(hour);
      vec3 amber=mix(vec3(1.,.674,.42),vec3(1.,.34,.143),smoothstep(-1.,1.,hour));
      sky=mix(sky,amber,warm*.85*exp(-elevation*4.));
      float density=smoothstep(.505,.59,clouds)*smoothstep(.015,.125,d.y);
      float edge=smoothstep(-.1,.16,body-fb(p+vec2(.095,.16)));
      vec3 vapour=mix(vec3(.46,.584,.76),vec3(1.06,1.048,1.),.27+.73*edge);
      vapour*=mix(vec3(1.),amber,warm*.53);
      sky=mix(sky,vapour,density*.89);
      sky+=vec3(1.,.8,.57)*(pow(facing,9.)*.37+pow(facing,320.)*.82+smoothstep(.9997,.9999,facing));
      sky=mix(sky,vec3(.415,.495,.587)*(.58+clouds*.73),cloud*.91);
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`
  }))
  scene.add(sky)
  return {sky,fill,sun,uniforms}
}
