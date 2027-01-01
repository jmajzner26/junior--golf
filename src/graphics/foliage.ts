import * as T from 'three'

// A branch is a collection of sprays, each with a sunlit edge and a cooler
// interior. Bake once on the CPU and share between every instance and LOD.
export function foliageAtlas(random:()=>number){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')!
  const leaf=(x:number,y:number,w:number,h:number,l:number)=>{
    const b=Math.min(255,Math.floor(l*255))
    c.fillStyle='rgb('+b+','+b+','+b+')'
    c.fillRect(x-w/2,y-h/2,w,h)
  }
  for(let variant=0;variant<3;variant++){
    c.save()
    c.translate(variant%2*512+256,Math.floor(variant/2)*512+256)
    for(let i=0;i<82;i++){
      const angle=i*2.4,dist=Math.sqrt(random())*(162+31*Math.cos(angle*(variant+3)))
      const x=dist*Math.cos(angle),y=dist*Math.sin(angle)
      const radius=21+random()*27
      const light=.48+random()*.35-y*.00085
      for(let j=0;j<78;j++){
        const a=j*2.4,d=Math.sqrt(random())*radius
        const v=d*Math.sin(a),u=d*Math.cos(a)
        const size=3+random()*7
        leaf(x+u,y+v,size,size*(.35+random()*.62),light+random()*.28-.16*v/radius)
      }
    }
    c.restore()
  }
  // Spruce bough, with secondary twigs curving back to the spine.
  c.save()
  c.translate(512,512)
  for(const side of [-1,1])for(let i=0;i<71;i++){
    const t=i/71,w=(.3+random()*.7)*(1-t*.78)*218
    for(let j=0;j<42;j++){
      const u=j/42
      leaf(256+side*(u*w+random()*13-7),453-t*414+27*u+random()*21,4+random()*7,4+random()*9,.48+.37*t+random()*.18+.12*u)
    }
  }
  c.restore()
  // Solid texel for wood and untextured parts sharing the same draw call.
  c.fillStyle='#fff'
  c.fillRect(243,243,26,26)
  const texture=new T.CanvasTexture(canvas)
  texture.anisotropy=2
  return texture
}

// All branches, bark and foliage for a species are one indexed mesh.
// Orient sprays in 3D, with upward-facing layers to close the crown in Sky View.
export function canopy(kind:number,low:boolean,r:()=>number){
  const pos:number[]=[],norm:number[]=[],uv:number[]=[],rgb:number[]=[],index:number[]=[]
  const V=T.Vector3
  const pine=kind===2,wide=kind===1?.78:1
  const bark=new T.Color(pine?0x604b39:0x685343)
  const green=new T.Color([0x638542,0x8da242,0x3e6c50][kind])
  function point(p:T.Vector3,n:T.Vector3,u:number,v:number,color:T.Color,shade:number){
    pos.push(p.x,p.y,p.z)
    norm.push(n.x,n.y,n.z)
    uv.push(u,v)
    rgb.push(color.r*shade,color.g*shade,color.b*shade)
  }
  function limb(a:T.Vector3,b:T.Vector3,start:number,end:number){
    const axis=b.clone().sub(a).normalize()
    const x=new V(0,0,1).cross(axis).normalize(),z=axis.clone().cross(x)
    const count=low?4:start>.16?9:5
    const base=pos.length/3
    for(let i=0;i<count;i++){
      const angle=2*Math.PI*i/count
      const n=x.clone().multiplyScalar(Math.cos(angle)).addScaledVector(z,Math.sin(angle))
      const light=.52+.42*r()
      point(a.clone().addScaledVector(n,start),n,.25,.75,bark,light)
      point(b.clone().addScaledVector(n,end),n,.25,.75,bark,light*.86)
      const k=base+i*2,j=base+(i+1)%count*2
      index.push(k,j,k+1,j,j+1,k+1)
    }
  }
  function spray(center:T.Vector3,yaw:number,pitch:number,w:number,h:number,tile:number,light:number){
    const base=pos.length/3
    const right=new V(Math.cos(yaw),0,-Math.sin(yaw))
    const up=new V(Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),Math.cos(yaw)*Math.sin(pitch))
    for(const side of [-1,1])for(const top of [-1,1]){
      const p=center.clone().addScaledVector(right,side*w/2).addScaledVector(up,top*h/2)
      const n=new V(p.x,.7+(p.y-center.y)*1.7,p.z).normalize()
      const u=(tile%2+(side>0?.99:.01))*.5,v=(1-Math.floor(tile/2)+(top>0?.99:.01))*.5
      point(p,n,u,v,green,light*(1+top*.21))
    }
    index.push(base,base+2,base+1,base+1,base+2,base+3)
  }
  const foot=new V(0,-.25,0),fork=new V(.09,3.1,.04)
  limb(foot,fork,pine?.34:.45,pine?.21:.26)
  limb(fork,new V(.07,pine?13.9:9.8,-.1),.26,.045)
  if(pine){
    const branches=low?40:105
    for(let i=0;i<branches;i++){
      const t=i/branches,a=i*2.4
      const radius=(3.1-2.58*t)*(.76+r()*.28)
      const y=2.6+10.55*t
      const p=new V(Math.sin(a)*radius*.49,y,Math.cos(a)*radius*.49)
      spray(p,a,1.98+r()*.32,radius*(low?2.1:1.27),radius*2.12,3,.85+r()*.55)
      if(!low&&i%3===0)limb(new V(0,y+.7,0),p,.077,.02)
      if(i%3===0)spray(p,a+1.5,.05,radius*1.77,low?2.9:2.2,3,1.04)
    }
    for(let i=0;i<3;i++)spray(new V(0,12.8,0),i*1.05,0,1.6,3.6,3,1.4)
  }else{
    const count=low?11:23
    for(let i=0;i<count;i++){
      const a=i*2.4,t=(i+.5)/count
      const y=5.2+t*5.5+r()*.56
      const d=wide*(2.8+r()*.93)*Math.sqrt(1-((y-7.1)/4.4)**2)
      const p=new V(d*Math.sin(a),y,d*Math.cos(a))
      const joint=p.clone().multiplyScalar(.57)
      joint.y=y-1.74
      if(!low||i<5){
        const root=new V(.09,2.65+t*4,.04)
        limb(root,joint,.16-t*.06,.085)
        limb(joint,p,.09,.02)
        if(!low)limb(joint,p.clone().add(new V(Math.cos(a),.3,-Math.sin(a))),.063,.02)
      }
      const sprays=low?3:6
      for(let j=0;j<sprays;j++){
        const b=a+j*1.97
        const q=p.clone().add(new V(Math.sin(b)*.72,r()-.5,Math.cos(b)*.75))
        const size=(low?6.2:3.8)+r()*1.3
        spray(q,b,j%3===2?1.25:.8*r()-.4,size*wide,size*.87,Math.floor(r()*3),.7+t*.63+r()*.31)
      }
    }
  }
  const geo=new T.BufferGeometry()
  for(const [key,arr,n] of [['position',pos,3],['normal',norm,3],['color',rgb,3],['uv',uv,2]] as const)
    geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
  geo.setIndex(index)
  return geo
}
