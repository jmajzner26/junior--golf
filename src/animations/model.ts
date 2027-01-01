import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const defaults={height:173,build:1,skin:1,hair:1,style:0,hat:0,top:0,color:0,bottom:0,glove:0}
export type Look=typeof defaults
const V=T.Vector3
type Row=[number,number,number,number?,number?]

// Cross sections are height, front-to-back radius, width radius and optional offsets.
export function tailor(rows:Row[],n=24){
  const positions:number[]=[],indices:number[]=[]
  rows.forEach(([y,x,z,dx=0,dz=0],i)=>{
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n
      positions.push(dx+x*Math.cos(a),y,dz+z*Math.sin(a))
      if(i){
        const l=(i-1)*n+j,r=(i-1)*n+(j+1)%n
        indices.push(l,l+n,r,r,l+n,r+n)
      }
    }
  })
  const k=(rows.length-1)*n
  for(let i=1;i<n-1;i++)indices.push(0,i,i+1,k,k+i+1,k+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
// Subdivide between cut lines so creases can run diagonally around the
// body without adding joints or changing the position of a cuff.
function fabric(rows:Row[],folds:number[]){
  const fine:Row[]=[]
  for(let i=1;i<rows.length;i++){
    const [y,x,z,dx=0]=rows[i-1],[h,a,b,offset=0]=rows[i]
    const steps=Math.ceil((h-y)/.011)
    for(let j=0;j<steps;j++){
      const t=j/steps
      fine.push([y+t*(h-y),x+t*(a-x),z+t*(b-z),dx+t*(offset-dx)])
    }
  }
  fine.push(rows[rows.length-1])
  const n=32,g=tailor(fine,n),p=g.getAttribute('position')
  const ao=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const a=(i%n)*2*Math.PI/n,y=p.getY(i)
    let relief=.0015*Math.sin(a*7+y*13),shade=1
    for(const h of folds){
      const d=y-h+.009*Math.cos(3*a+h*26)+.019*Math.sin(a+h*16)
      const trough=Math.exp(-((d/.012)**2))
      relief+=.003*Math.exp(-(((d-.018)/.014)**2))-.002*trough
      shade-=.14*trough
    }
    const t=(y-fine[0][0])/(fine[fine.length-1][0]-fine[0][0])
    relief*=T.MathUtils.smoothstep(Math.min(t,1-t),0,.06)
    p.setXYZ(i,p.getX(i)+Math.cos(a)*relief,y,p.getZ(i)+Math.sin(a)*relief)
    ao[i]=shade*(.89+.11*Math.abs(Math.cos(a)))*(i%n===8||i%n===24?.88:1)
  }
  g.setAttribute('shade',new T.BufferAttribute(ao,1))
  return g
}

export function rounded(x:number,y:number,z:number,r:number){
  return new RoundedBoxGeometry(x,y,z,2,r)
}
export function golferModel(look:Look){
  const bones:T.Bone[]=[]
  function joint(name:string,parent:T.Bone|null,x=0,y=0,z=0){
    const b=new T.Bone()
    b.name=name
    b.position.set(x,y,z)
    parent?.add(b)
    bones.push(b)
    return b
  }
  const size=[.88,1,1.14][look.build]
  const pelvis=joint('pelvis',null)
  const spine=joint('lumbar',pelvis,0,.085)
  const chest=joint('thorax',spine,0,.232)
  const neck=joint('neck',chest,0,.201)
  const head=joint('head',neck,.01,.135)
  const limbs=[-1,1].map(sign=>{
    const name=sign<0?'lead':'trail'
    const upper=joint(name+' shoulder',chest,0,.146,sign*.177*size)
    const elbow=joint(name+' elbow',upper,0,-.313)
    const hand=joint(name+' wrist',elbow,0,-.295)
    const hip=joint(name+' hip',pelvis,0,0,sign*.087*size)
    const knee=joint(name+' knee',hip,0,-.442)
    const foot=joint(name+' ankle',knee,0,-.432)
    return {sign,upper,elbow,hand,hip,knee,foot}
  })
  pelvis.updateMatrixWorld(true)
  const pos:number[]=[],rgb:number[]=[],indices:number[]=[],bi:number[]=[],weights:number[]=[]
  function sew(b:T.Bone,g:T.BufferGeometry,hex:number,blend?:(y:number)=>number){
    const p=g.getAttribute('position'),c=new T.Color(hex),offset=pos.length/3
    const shade=g.getAttribute("shade")
    const a=bones.indexOf(b),other=bones.indexOf(b.parent as T.Bone)
    const origin=b.getWorldPosition(new V())
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),amount=blend?blend(y):0
      pos.push(origin.x+p.getX(i),origin.y+y,origin.z+p.getZ(i))
      const light=shade?.getX(i)??1
      rgb.push(c.r*light,c.g*light,c.b*light)
      bi.push(a,Math.max(0,other),0,0)
      weights.push(1-amount,amount,0,0)
    }
    if(g.index)for(let i=0;i<g.index.count;i++)indices.push(offset+g.index.getX(i))
    else for(let i=0;i<p.count;i++)indices.push(offset+i)
    g.dispose()
  }
  function oval(b:T.Bone,c:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0){
    sew(b,new T.SphereGeometry(1,16,12).scale(w,h,d).rotateZ(tilt).translate(x,y,z),c)
  }
  function trim(b:T.Bone,c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.002,angle=0){
    sew(b,rounded(w,h,d,r).rotateZ(angle).translate(x,y,z),c)
  }
  const skin=[0xffd1ae,0xc98355,0x945434,0x54301f,0x854932][look.skin]
  const hair=[0x181616,0x432719,0x884323,0xc99355][look.hair]
  const shirt=[0x076e69,0x173461,0xa53843,0xe4eaf1,0x635693,0xd7a750][look.color]
  const navy=0x142537,white=0xf6f6ed,gold=0xfac26a
  const pants=[0xd9c6a7,0x22334c,0xcac5b8,0x1c354a][look.bottom]
  const shorts=look.bottom>=2
  const trouser=(rows:Row[],folds:number[])=>shorts?tailor(rows):fabric(rows,folds)
  const zip=look.top===1
  const trimColor=look.color===3?navy:white
  const ring=(b:T.Bone,color:number,y:number,x:number,z:number,h:number)=>
    sew(b,tailor([[y-h/2,x,z],[y+h/2,x,z]]),color)
  // Waist and shirt overlap at the belt. Blend the lower chest into the lumbar joint.
  sew(pelvis,tailor([[-.087,.072,.125],[-.036,.115,.162],[.045,.114,.151],[.094,.099,.142]].map(([y,x,z])=>[y,x*size,z*size])),pants)
  oval(pelvis,shirt,0,.117,0,.106*size,.054,.144*size)
  ring(pelvis,navy,.075,.112*size,.152*size,.037)
  trim(pelvis,0xc4cdd2,.113*size,.076,0,.009,.029,.052)
  for(const side of [-1,1])trim(pelvis,pants,.089*size,.076,side*.094*size,.015,.045,.013)
  sew(chest,fabric([[-.242,.104,.142],[-.209,.119,.157],[-.189,.113,.15],[-.15,.108,.145],
    [-.089,.11,.146],[-.025,.116,.156],[.043,.127,.174],[.11,.128,.188],[.151,.109,.191],[.18,.088,.15],[.207,.064,.069]]
    .map(([y,x,z])=>[y,x*size,z*size]),[-.202,-.155,-.106,.119]),shirt,y=>T.MathUtils.smoothstep(-y,.025,.218))
  oval(neck,skin,.006,.043,0,.059,.108,.061)
  ring(chest,shirt,.21,.076,.081,zip?.085:.046)
  ring(chest,trimColor,zip?.25:.231,.077,.082,.005)
  for(const s of [-1,1]){
    if(!zip)trim(chest,shirt,.087,.182,s*.041,.055,.043,.05,.006,-.73)
    trim(chest,trimColor,.112*size,.119,s*.085,.008,.007,.022,.002,s*.3)
  }
  trim(chest,zip?navy:shirt,.124*size,.133,0,.01,zip?.16:.099,.017,.003,-.18)
  if(zip)trim(chest,gold,.126*size,.181,0,.012,.025,.009)
  else for(const y of [.108,.141,.17])oval(chest,white,.135*size-(y-.108)*.19,y,0,.004,.004,.004)
  // Face with tapered jaw, brow, ears and sculpted hairline.
  sew(head,tailor([[-.109,.038,.032,.039],[-.091,.069,.063,.023],[-.048,.085,.079,.013],
    [-.008,.099,.084,.001],[.049,.101,.085],[.099,.081,.073],[.127,.034,.04]]),skin)
  oval(head,skin,.095,-.026,0,.015,.019,.013,-.25)
  oval(head,0x84443a,.097,-.058,0,.003,.003,.02)
  for(const s of [-1,1]){
    oval(head,skin,-.006,-.02,s*.084,.017,.032,.012)
    oval(head,white,.093,-.006,s*.034,.007,.009,.015)
    oval(head,0x281e1a,.099,-.006,s*.034,.004,.008,.006)
    oval(head,hair,.094,.012,s*.034,.005,.004,.021)
    oval(head,hair,.012,.016,s*.081,.019,.032,.007)
  }
  if(look.hat===2){
    oval(head,hair,-.034,.047,0,.087,.095,.091)
    oval(head,hair,.018,.081,0,.091,.06,.087)
  }else oval(head,hair,-.037,.023,0,.078,.071,.088)
  if(look.style===1)for(let i=0;i<27;i++){
    const a=i*2.4
    oval(head,hair,(look.hat===2?.091:.077)*Math.cos(a)-.012,(look.hat===2?.055:.016)+.022*Math.sin(i)+.026*Math.cos(a),(look.hat===2?.079:.069)*Math.sin(a),.032,.036,.03)
  }
  if(look.style===2){
    oval(head,hair,-.106,.005,0,.039,.059,.05)
    oval(head,hair,-.144,-.079,0,.043,.13,.045,-.4)
    ring(head,shirt,.112,.072,.066,.012)
    oval(head,shirt,-.121,.009,0,.019,.028,.039)
  }
  if(look.style===3&&look.hat===2)for(let i=-3;i<=3;i++)
    oval(head,hair,.053,.091,i*.021,.064,.054,.025,.36)
  if(look.hat!==2){
    const cap=look.hat===0?white:navy
    sew(head,tailor([[.033,.116,.098,-.005],[.064,.117,.098,-.006],[.106,.106,.091,-.007],[.142,.072,.066,-.01],[.157,.022,.024,-.01]]),cap)
    oval(head,cap,-.01,.158,0,.011,.008,.011)
    oval(head,navy,.127,.031,0,.076,.008,.094,-.1)
    oval(head,cap,.126,.036,0,.077,.009,.095,-.1)
    trim(head,look.hat?white:shirt,.107,.083,0,.009,.027,.009,.002,.28)
    trim(head,look.hat?white:shirt,.106,.083,-.015,.009,.027,.009,.002,.28)
    for(const s of [-1,1])oval(head,navy,-.014,.097,s*.095,.005,.005,.003)
  }
  for(const {sign,upper,elbow,hand,hip,knee,foot} of limbs){
    const muscle=size*.97
    oval(upper,shirt,0,0,0,.066*size,.051,.063*size)
    const sleeve=zip?shirt:skin
    const smooth=(y:number)=>.42*T.MathUtils.smoothstep(y,-.065,.011)
    sew(upper,tailor([[-.33,.038,.038],[-.28,.045,.044],[-.188,.054,.052],[-.106,.055,.055],[.008,.057,.055]].map(([y,x,z])=>[y,x*muscle,z*muscle])),sleeve)
    sew(upper,fabric([[-.183,.059,.059],[-.137,.066,.063],[-.063,.069,.068],[0,.067,.065],[.032,.052,.049],[.046,.024,.023]].map(([y,x,z])=>[y,x*size,z*size]),[-.139,-.052]),shirt,smooth)
    if(!zip)ring(upper,trimColor,-.169,.062*size,.062*size,.006)
    oval(elbow,sleeve,0,0,0,.043*size,.044,.043*size)
    sew(elbow,tailor([[-.296,.027,.026],[-.251,.031,.029],[-.14,.041,.039],[-.077,.048,.045],[-.026,.045,.041],[.014,.038,.038]].map(([y,x,z])=>[y,x*muscle,z*muscle])),sleeve,smooth)
    if(zip)ring(elbow,shirt,-.26,.033*size,.033*size,.045)
    const glove=sign===-1&&look.glove!==2
    const palm=glove?(look.glove===0?white:navy):skin
    ring(elbow,palm,-.286,.03,.029,.04)
    oval(hand,palm,0,0,.014,.039,.05,.031)
    for(let i=0;i<4;i++)oval(hand,palm,.006,(i-1.5)*.019,-.009,.036,.011,.017)
    oval(hand,palm,-.028,-.008,-.005,.014,.041,.018,.28)
    if(glove)trim(hand,shirt,.032,.012,.014,.008,.02,.021)
    const leg=shorts?skin:pants
    sew(hip,trouser([[-.46,.054,.051],[-.404,.06,.057],[-.3,.069,.067],[-.179,.081,.076],[-.063,.091,.08],[.03,.094,.077]].map(([y,x,z])=>[y,x*size,z*size]),[-.382,-.335,-.105]),leg)
    if(shorts)sew(hip,tailor([[-.367,.081,.078],[-.317,.083,.077],[-.14,.097,.082],[.036,.105,.081]].map(([y,x,z])=>[y,x*size,z*size])),pants)
    oval(knee,leg,.008,0,0,.056*size,.055,.052*size)
    sew(knee,trouser([[-.432,.041,.038],[-.393,.045,.04],[-.34,.042,.04],[-.242,.047,.043],[-.135,.062,.055],[-.056,.057,.052],[.016,.052,.051]]
      .map(([y,x,z])=>[y,x*size,z*size,y<-.06?-.008:0]),[-.381,-.331,-.088,-.046]),leg,smooth)
    if(shorts)ring(knee,white,-.383,.048,.046,.109)
    trim(foot,navy,.055,-.062,0,.273,.025,.108,.012)
    trim(foot,white,.056,-.047,0,.276,.024,.111,.011)
    oval(foot,white,.077,-.023,0,.122,.036,.055,-.085)
    oval(foot,white,.009,-.006,0,.086,.053,.052)
    for(let i=0;i<4;i++)trim(foot,0xc5cbd2,.06+i*.014,.035-i*.006,0,.007,.005,.063)
    for(const s of [-1,1]){
      trim(foot,shirt,.018,-.012,s*.052,.062,.013,.005,.002,-.44)
      trim(foot,navy,.073,-.016,s*.052,.058,.009,.005,.002,.31)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bi,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const body=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}))
  body.name='Junior golfer'
  body.add(pelvis)
  body.bind(new T.Skeleton(bones))
  body.frustumCulled=false
  body.receiveShadow=true
  body.castShadow=true
  return {body,pelvis,spine,chest,neck,head,limbs,size}
}
export type Rig=ReturnType<typeof golferModel>
