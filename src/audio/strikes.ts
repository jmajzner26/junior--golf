import type { GolfClub, ShotInput } from '../shared/index.ts'

// Each mode is a face/body resonance [Hz, amplitude, decay in seconds].
// A short broadband crack excites the face, then the body rings down.
const profiles = {
  Driver: {peak:.94, crack:1.75, turf:.10, modes:[
    [195,.58,.021],[875,.31,.014],[2460,.44,.027],[3870,.48,.046],[5150,.31,.026],[6930,.23,.016]]},
  Wood: {peak:.85, crack:1.4, turf:.16, modes:[
    [255,.56,.018],[1130,.3,.015],[2080,.42,.029],[3280,.33,.034],[4800,.22,.019]]},
  Iron: {peak:.86, crack:1.45, turf:.42, modes:[
    [183,.6,.025],[620,.45,.013],[1570,.46,.014],[3020,.38,.019],[5220,.19,.009]]},
  Wedge: {peak:.76, crack:.93, turf:.75, modes:[
    [290,.32,.018],[948,.32,.009],[2260,.4,.012],[4670,.42,.015],[6730,.32,.008]]},
  Putter: {peak:.56, crack:.39, turf:0, modes:[
    [530,.38,.009],[1380,.48,.006],[2630,.54,.011],[4300,.24,.005]]}
}
export type Sound = keyof typeof profiles | 'Horn'
export const choices:Sound[]=['Driver','Wood','Iron','Wedge','Putter','Horn']

export function clubSound(club:GolfClub):Sound {
  switch(club.kind){
    case 'wood': return club.id==='D'?'Driver':'Wood'
    case 'iron': return 'Iron'
    case 'wedge': return 'Wedge'
    case 'putter': return 'Putter'
  }
}

export function shotLevel(input:ShotInput) {
  const touch=input.type==='chip'||input.type==='pitch'||input.type==='flop'
  return (.32+.68*Math.sqrt(Math.min(1,Math.max(0,input.power))))*(touch?.75:1)
}

const tau=2*Math.PI
const {sin,exp}=Math
// Generate once per sound. Fixed noise keeps previews identical to strikes.
export function waveform(sound:Sound,rate:number) {
  const out=new Float32Array(Math.ceil(rate*(sound==='Horn'?.36:sound==='Putter'?.09:.32)))
  let seed=7811
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
  if(sound==='Horn'){
    // A short air horn with a pressure transient and a soft release.
    for(let i=0;i<out.length;i++){
      const t=i/rate
      const phase=tau*(344*t-.38*(1-exp(-t*95)))
      const air=(1-exp(-t*140))*exp(-Math.max(0,t-.19)*33)
      out[i]=air*(.17*sin(phase)+.074*sin(phase*2)+.06*sin(phase*3)+.022*sin(phase*5)+.01*noise())
    }
    return out
  }
  const p=profiles[sound]
  const putt=sound==='Putter'
  const lowPass=1-exp(-tau*2300/rate),softPass=1-exp(-tau*520/rate)
  let peak=0,low=0,soft=0
  for(let i=0;i<out.length;i++){
    const t=i/rate, white=noise()
    low+=lowPass*(white-low)
    soft+=softPass*(low-soft)
    const crack=p.crack*(white-low)*exp(-t/(putt?.002:.005))
    const lag=Math.max(0,t-(sound==='Wedge'?.012:.006))
    const grass=p.turf*(low+soft*2)*(1-exp(-lag*430))*exp(-lag/(sound==='Wedge'?.055:.035))
    let face=0
    for(const [hz,amp,decay] of p.modes)face+=amp*sin(tau*hz*t)*exp(-t/decay)
    const air=putt?0:(.7*low+1.2*soft)*exp(-t/.033)
    out[i]=(face+crack+grass+air)*(1-exp(-t*23000))
    peak=Math.max(peak,Math.abs(out[i]))
  }
  // Short outdoor reflections, with no echo on a tap-in.
  const delays=[.026,.043,.071,.095,.139].map(t=>Math.round(rate*t))
  for(let i=out.length-1;i>=0;i--){
    let echo=0
    if(!putt)for(let j=0;j<delays.length;j++){
      const k=i-delays[j]
      if(k>0)echo+=(out[k]+out[k-1])*.065/(1+j*.48)
    }
    out[i]=(out[i]+echo)*p.peak/peak*Math.min(1,(out.length-1-i)/128)
  }
  return out
}
