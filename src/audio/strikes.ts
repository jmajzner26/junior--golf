import type { GolfClub, GolfBall, ShotInput } from '../shared/index.ts'

export const choices=['Driver','Wood','Iron','Wedge','Putter','Horn','Green','Sand','Water'] as const
export type Sound = typeof choices[number] | 'Fairway' | 'Rough' | 'Swing'

export function clubSound(club:GolfClub):Sound {
  switch(club.kind){
    case 'wood': return club.id==='D'?'Driver':'Wood'
    case 'iron': return 'Iron'
    case 'wedge': return 'Wedge'
    case 'putter': return 'Putter'
  }
}

// Keep the attack from the selected club, even for a chip with a short iron.
// Shorter shafts and higher lofts give a lighter, brighter strike.
export function tuning(club:GolfClub) {
  if(club.kind==='putter')return 1
  const reference={wood:12,iron:32,wedge:52}[club.kind]
  return 1+Math.min(.12,Math.max(-.12,((club.loft??reference*Math.PI/180)*180/Math.PI-reference)*.009))
}

export function shotLevel(input:ShotInput) {
  const touch=input.type==='chip'||input.type==='pitch'||input.type==='flop'
  return (.32+.68*Math.sqrt(Math.min(1,Math.max(0,input.power))))*(touch?.75:1)
}

export function landingSound(ball:GolfBall):Sound|undefined {
  switch(ball.surface){
    case 'water': return 'Water'
    case 'green': return 'Green'
    case 'fringe': case 'tee': case 'fairway': return 'Fairway'
    case 'rough': return 'Rough'
    case 'sand': return 'Sand'
  }
}

const tau=2*Math.PI
const {sin,exp}=Math
// Peak and buffer length in seconds. The compact transients need more
// headroom than a sustained sound such as the horn or spray.
const limits:Record<Sound,[number,number]>={
  Driver:[.96,.54],Wood:[.9,.43],Iron:[.93,.41],Wedge:[.82,.35],Putter:[.54,.105],
  Swing:[.21,.16],Green:[.61,.21],Fairway:[.68,.19],Rough:[.5,.25],Sand:[.52,.32],
  Water:[.35,.48],Horn:[.32,.36]
}

export function waveform(sound:Sound,rate:number) {
  const [peak,duration]=limits[sound]
  const out=new Float32Array(Math.ceil(rate*duration))
  let seed=7811
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
  const random=()=>.5+.5*noise()
  // Separate bursts for compression, face contact, turf and displaced air.
  // Band-limit each with a pair of cascaded low passes and a high pass.
  function burst(start:number,attack:number,decay:number,lo:number,hi:number,amount:number) {
    const a=1-exp(-tau*lo/rate),b=1-exp(-tau*hi/rate)
    let slow=0,fast=0,mid=0
    const first=Math.floor(rate*start),last=Math.min(out.length,first+Math.ceil(rate*decay*7))
    for(let i=first;i<last;i++){
      const t=(i-first)/rate
      fast+=b*(noise()-fast)
      mid+=b*(fast-mid)
      slow+=a*(mid-slow)
      out[i]+=(mid-slow)*amount*Math.sqrt(rate/hi)*(1-exp(-t/attack))*exp(-t/decay)
    }
  }
  // A short impulse that changes pitch as the compressed material releases.
  function pulse(start:number,hz:number,sweep:number,decay:number,amount:number) {
    const first=Math.floor(rate*start),last=Math.min(out.length,first+Math.ceil(rate*decay*6))
    for(let i=first;i<last;i++){
      const t=(i-first)/rate
      const phase=hz*t+sweep*decay*(1-exp(-t/decay))
      out[i]+=sin(tau*phase)*amount*exp(-t/decay)
    }
  }

  if(sound==='Horn'){
    for(let i=0;i<out.length;i++){
      const t=i/rate
      const phase=tau*(344*t-.38*(1-exp(-t*95)))
      const air=(1-exp(-t*140))*exp(-Math.max(0,t-.19)*33)
      out[i]=air*(.17*sin(phase)+.074*sin(phase*2)+.06*sin(phase*3)+.022*sin(phase*5)+.01*noise())
    }
    return out
  }
  if(sound==='Water'){
    // Tiny bubbles rise in pitch as the cavity closes. A few isolated
    // drops follow the main splash, without a low-frequency impact.
    burst(0,.0015,.019,930,5300,.24)
    burst(.012,.012,.065,1400,9700,.20)
    burst(.044,.008,.056,760,4100,.15)
    pulse(.011,700,-230,.009,.24)
    pulse(.057,1085,-376,.008,.18)
    for(let j=0;j<84;j++){
      const d=random()**1.7
      const start=.016+.418*d, hz=820+random()**2*4300
      const size=(.035+.15*random())*(1-d)**.8
      pulse(start,hz,-hz*.16,.0012+3/hz,size)
      burst(start,.00045,.004,1800,8900,size*1.12)
    }
  }else if(sound==='Swing'){
    burst(0,.008,.07,200,1300,.85)
    burst(.04,.01,.048,750,4000,.29)
    burst(.071,.025,.039,120,660,.75)
    for(let i=0;i<out.length;i++)out[i]*=(i/out.length)**2.5
  }else if(sound==='Green'||sound==='Fairway'||sound==='Rough'||sound==='Sand'){
    const firm=sound==='Fairway', soft=sound==='Sand'||sound==='Rough'
    pulse(0,firm?128:81,firm?181:125,.013,soft?.46:1)
    burst(0,.0004,.016,65,firm?1050:520,1.2)
    burst(.001,.0003,firm?.005:.009,550,firm?5200:2900,soft?.18:.49)
    if(soft)burst(.003,.006,sound==='Sand'?.059:.039,650,sound==='Sand'?9400:3200,sound==='Sand'?.54:.32)
  }else if(sound==='Putter'){
    burst(0,.00008,.0018,1050,9100,1.2)
    pulse(.0002,620,260,.005,.91)
    pulse(0,2450,110,.005,.42)
    pulse(.0003,3480,-64,.003,.37)
    burst(.001,.0004,.009,500,1800,.46)
  }else{
    const driver=sound==='Driver',wood=sound==='Wood',wedge=sound==='Wedge'
    pulse(0,143,399,.006,wedge?.63:1.31)
    burst(0,.00012,.006,370,2100,wedge?.85:1.25)
    burst(0,.00006,wedge?.0028:.0045,2100,12400,wedge?1.3:1.08)
    burst(.0008,.001,.028,120,1350,.34)
    if(driver||wood){
      // The hollow head vibrates at several closely spaced frequencies.
      // The smaller wood has less sustain and more low-frequency body.
      const modes=driver?[1780,2960,3930,4870,6160]:[910,1710,2440,3190]
      for(const hz of modes){
        for(let i=0;i<4;i++){
          pulse(random()*.001,hz*(1+noise()*.025),noise()*65,
            (driver?.023:.013)*(.65+random()*.7),.041+random()*.039)
        }
      }
      burst(.002,.001,driver?.016:.011,1350,driver?7100:3750,.48)
      burst(.004,.001,.02,90,730,wood?.83:.49)
      if(wood)burst(.011,.002,.032,340,3850,.31)
    }else{
      // Ball first, then the leading edge takes a divot. A wedge has
      // a shorter snap and a longer brush across the grass.
      burst(.001,.0003,.008,1700,wedge?9200:4600,.57)
      pulse(0,wedge?4120:2130,240,.006,.62)
      pulse(.001,wedge?2660:1370,95,.006,.42)
      burst(wedge?.006:.009,.001,.022,80,610,wedge?.48:.78)
      burst(.006,.005,wedge?.043:.027,1200,wedge?9400:4100,wedge?.34:.23)
    }
    // Diffuse, quiet outdoor reflections from the strike.
    const strike=out.slice(0,Math.floor(rate*.09))
    for(let j=0;j<60;j++){
      const offset=Math.floor(rate*(.021+.205*random()**2))
      const gain=noise()*.129*exp(-offset/(rate*.14))
      for(let i=0;i<strike.length;i++)out[offset+i]+=strike[i]*gain
    }
  }
  let max=0
  for(let i=0;i<out.length;i++){
    out[i]=Math.tanh(out[i]*.46)*Math.min(1,(out.length-1-i)/(.008*rate))
    max=Math.max(max,Math.abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]*=peak/max
  return out
}
