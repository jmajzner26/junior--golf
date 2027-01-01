import * as T from 'three'
import type {Layout} from '../world/generator.ts'
import * as brook from '../world/course.ts'
import {YARD} from '../shared/units.ts'
import {randomSource,type Cast} from './grove.ts'

export function details(scene:T.Scene,cast:Cast,layout?:Layout){
  const {fields,pathX,length,crossings,end}=layout??brook
  const links=layout?.theme==='atlantic',ridge=layout?.theme==='ridge',palm=layout?.theme==='palm'
  const boxes=layout?.boxes??[{x:0,z:0},{x:0,z:-3}]
  const r=randomSource(938)
  const obj=new T.Object3D()
  const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,16),new T.SphereGeometry(.5,12,8),new T.ConeGeometry(.71,1,4)]
  const batch=shapes.map(()=>[] as [T.Matrix4,T.Color][])
  function add(x:number,y:number,s:number,w:number,h:number,d:number,color:number,k=0,yaw=0,roll=0){
    obj.position.set(x,y,-s)
    obj.scale.set(w,h,d)
    obj.rotation.set(0,yaw,roll)
    obj.updateMatrix()
    batch[k].push([obj.matrix.clone(),new T.Color(color)])
  }
  const wood=0x936343,cream=0xf9efcf,iron=0x273333
  for(const sign of [-1,1]){
    for(const [i,box] of boxes.entries()){
      const s=-box.z,x=box.x+sign*1.62,y=fields(x,s)(0)
      add(x,y+.09,s,.185,.18,.185,[0x184e76,cream,0xac3630][i],2)
      add(x,y+.055,s,.19,.018,.19,0xcfa459,1)
      cast(x+.06,s,.24,.16)
    }
    for(const [yards,color] of [[100,0xbd3025],[150,cream],[200,0x215782]]){
      const s=length-yards*YARD,x=sign*23,y=fields(x,s)(0)
      if(s<5||fields(x,s)(5)<1||fields(x,s)(2)<1)continue
      add(x,y+.37,s,.117,.84,.117,cream,1)
      add(x,y+.69,s,.12,.24,.12,color,1)
      cast(x,s,.5,.2)
    }
    for(let i=0;i<(links||palm?0:40);i++){
      const s=3*i+4,x=sign*37,y=fields(x,s)(0)
      if(fields(x,s)(2)<5||fields(x,s)(5)<6||fields(x,s+3)(5)<6)continue
      add(x,y+.51,s,.15,1.2,.15,wood)
      const dy=fields(x,s+3)(0)-y
      for(const h of [.44,.93])add(x,y+h+dy*.5,s+1.5,Math.hypot(3,dy)+.12,.11,.068,0xb18159,0,Math.PI/2,Math.atan2(dy,3))
    }
  }
  for(const {x,from,to,halfWidth:w,height} of crossings){
    for(let s=from;s<to;s+=.5){
      const y=height(s),dy=height(s+.5)-y
      const angle=Math.atan2(dy,.5)
      const h=Math.hypot(.5,dy)
      // Offset the plank by its half-thickness along the deck normal.
      add(x,y+dy/2-.07*Math.cos(angle),s+.25+.07*Math.sin(angle),h,.14,2*w,
        s%1?wood:0xa9764d,0,Math.PI/2,angle)
      if((s-from)%2===0)for(const a of [x-w+.09,x+w-.09]){
        const ground=fields(a,s)(0),span=Math.min(2,to-s),rise=height(s+span)-y
        add(a,(ground+y+.95)/2,s,.13,y-ground+1.16,.13,0x674631)
        for(const rail of [.48,.94])
          add(a,y+rail+rise/2,s+span/2,Math.hypot(span,rise)+.04,.1,.11,wood,0,Math.PI/2,Math.atan2(rise,span))
      }
    }
  }
  for(const s of [9,13,length-30]){
    const x=pathX(s),y=fields(x,s)(0)
    if(fields(x,s)(5)<3)continue
    cast(x,s,2,1.8)
    add(x,y+.45,s,1.24,.31,2.3,0x174438)
    add(x,y+.69,s+.77,1.23,.22,.7,cream)
    add(x,y+.81,s-.25,1.13,.17,.51,0xe2d3b4)
    add(x,y+1.04,s-.54,1.13,.52,.13,cream)
    add(x,y+1.82,s,1.4,.11,2.14,cream)
    for(const a of [-.55,.55])for(const b of [-.72,.72]){
      add(x+a,y+.28,s+b,.53,.21,.53,0x202329,1,0,Math.PI/2)
      add(x+a*1.2,y+.28,s+b,.29,.035,.29,0xb3b3a7,1,0,Math.PI/2)
      add(x+a,y+1.15,s+b,.045,1.29,.045,iron)
    }
  }
  // Shingled pavilion with a columned veranda, dormers and a cupola.
  const cx=22,cs=length+41,base=layout?fields(cx,cs)(0)-.8:4.4
  if(links){
    // Striped beacon on the headland acts as a sight line along the coast.
    const x=58,s=length+18,y=fields(56,s)(0)
    for(let i=0;i<6;i++)add(x,y+2.25+4.5*i,s,8-i*.52,4.56,8-i*.52,i%2?0xab4232:cream,1)
    add(x,y+27.1,s,8,.82,8,iron,1)
    add(x,y+29.3,s,4.9,4,4.9,0xffdc8a,1)
    add(x,y+32.1,s,6.7,2.4,6.7,iron,3,Math.PI/4)
    for(let k=0;k<8;k++)add(x+2.46*Math.cos(k*.785),y+29.3,s+2.46*Math.sin(k*.785),.24,4,.24,iron,1)
    for(let k=0;k<4;k++){
      const sx=154+42*k,ss=length*.24+length*.18*k
      add(sx,layout!.waterLevel+.28,ss,14,1.7,4,cream)
      add(sx,layout!.waterLevel+6,ss,.24,12,.24,iron)
      add(sx+2.2,layout!.waterLevel+5.6,ss,5,10,1,cream,3)
    }
  }
  if(!links&&!palm){
  for(const side of [-1,0,1]){
    const a=cx+side*15,h=side?7:10
    add(a,base+h/2-3,cs,15,h+6,14,cream)
    add(a,base+h,cs,16,.46,15,0xfaf5df)
    add(a,base+h+2,cs,16,4,15,0x344553,3,Math.PI/4)
    add(a,base+.2,cs-8,15,.47,3,0xc6b498)
    add(a,base+3.73,cs-8,15,.34,3,cream)
    for(let j=-2;j<=2;j++){
      add(a+j*3,base+1.95,cs-9,.27,3.6,.27,cream,1)
      for(let k=0;k<2;k++){
        add(a+j*3,base+1.87+k*3.23,cs-7,1.54,2.27,.14,0x2b4853)
        add(a+j*3,base+1.87+k*3.23,cs-7.1,.07,2.28,.1,cream)
      }
    }
  }
  add(cx,base+14,cs,3,4,3,cream)
  add(cx,base+17,cs,4,3,4,0x325861,3,Math.PI/4)
  }
  for(let j=0;j<(links||palm?0:240);j++){
    const s=length+32+r()*23,x=r()*120-60
    if(x> -6&&x<46&&s<length+50)continue
    add(x,fields(x,s)(0)+3,s,5+r()*7,7+r()*14,6,0x446338,2)
  }
  // Extend the boundary under the outer stands and close the view from high shots.
  if(ridge){
    const rock=new T.DodecahedronGeometry(1,0)
    const wall=new T.InstancedMesh(rock,new T.MeshLambertMaterial({color:0x817d76}),260)
    for(let i=0;i<260;i++){
      const x=(i%2?1:-1)*(51+r()*22),s=r()*end
      obj.position.set(x,fields(x,s)(0),-s)
      obj.rotation.set(r(),r()*6,r())
      obj.scale.set(2+r()*4,2+r()*6,3+r()*5)
      obj.updateMatrix()
      wall.setMatrixAt(i,obj.matrix)
    }
    scene.add(wall)
  }
  const ground=new T.MeshLambertMaterial({color:links?0x9b974f:0x45622e,side:T.DoubleSide})
  const floor=new T.Mesh(new T.PlaneGeometry(950,1050),ground)
  floor.rotation.x=-Math.PI/2
  floor.position.set(0,layout?-54:-4,-length/2)
  if(links){
    const ocean=new T.Mesh(new T.PlaneGeometry(800,1400),new T.MeshPhongMaterial({color:0x43869b,shininess:75}))
    ocean.rotation.x=-Math.PI/2
    ocean.position.set(465,layout!.waterLevel-.5,-length/2)
    scene.add(ocean)
  }
  floor.name='surrounds'
  scene.add(floor)
  const material=new T.MeshLambertMaterial()
  batch.forEach((items,k)=>{
    const m=new T.InstancedMesh(shapes[k],material,items.length)
    items.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)})
    scene.add(m)
  })
  // Fold several slopes into the skyline. Shared samples at the seam keep
  // the backdrop continuous even on holes facing away from the clubhouse.
  if(links||palm)return
  for(let layer=0;layer<3;layer++){
    const steps=640,rows=12
    const geo=new T.BufferGeometry(),positions=[],colors=[],indices=[]
    const rock=new T.Color(ridge?0x596576:0x415d61)
    const forest=new T.Color(ridge?0x213f40:0x354f41)
    const snow=new T.Color(0xeff5ff)
    const haze=new T.Color(0x94b8ce)
    for(let i=0;i<=steps;i++){
      const a=2*Math.PI*i/steps
      const height=(ridge?1.96:1)*(22+layer*20+10*Math.sin(a*9+layer*3)
        +6*Math.cos(a*23+layer)+2.8*Math.cos(a*47)+1.25*Math.sin(a*133+layer))
      for(let j=0;j<=rows;j++){
        const t=j/rows,b=a+.035*Math.sin(3*a+4*t)+.008*Math.sin(11*a+t*6)
        const folds=Math.sin(28*b+layer)+.62*Math.cos(54*b)+.28*Math.cos(136*b)+.19*Math.sin(215*b)
        const radius=265+layer*48+t*79+folds*(ridge?11:5)
        const y=j===0?-61:height*t+folds*t*(ridge?4:1.2)+Math.sin(a*277+j*7)*t*(ridge?3:.6)
        positions.push(radius*Math.cos(a),y,radius*Math.sin(a))
        const c=forest.clone().lerp(rock,T.MathUtils.smoothstep(y,13,ridge?64:46))
        if(ridge)c.lerp(snow,T.MathUtils.smoothstep(y+folds*15+8*Math.sin(a*170+j),87,101))
        c.multiplyScalar(1+folds*.19+Math.sin(a*237+j*5)*.13).lerp(haze,.065+layer*.085)
        colors.push(c.r,c.g,c.b)
        const k=i*(rows+1)+j
        if(i<steps&&j<rows)indices.push(k,k+rows+1,k+1,k+1,k+rows+1,k+rows+2)
      }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const m=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    m.name='ridge'
    m.position.z=-length/2
    scene.add(m)
  }
}
