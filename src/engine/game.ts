import { createStore } from 'zustand/vanilla'
import { recommend } from '../gameplay/setup.ts'
import { fitGolfer } from '../gameplay/bag.ts'
import { addressPlan, plan, selectClub, shotTypes } from '../gameplay/planning.ts'
import { greenGrid, readGreen } from '../physics/green.ts'
import { DEFAULT_STIMP } from '../physics/surfaces.ts'
import { drops, penalty } from '../gameplay/relief.ts'
import { meter, MAX_POWER, MIN_PRESS_MS, sampleSwing } from '../gameplay/swing.ts'
import { resolveStrike } from '../physics/strike.ts'
import { atRest, simulate, STEP } from '../physics/shot.ts'
import type { Path } from '../physics/shot.ts'
import type { Course, GameEvents, GameState, Golfer, ShotInput, SwingConditions, SwingMeter, Weather } from '../shared/index.ts'
import type { GolfBall, Point, PuttingSettings, ShotType } from '../shared/index.ts'
import { bearing, clamp, distance, FOOT } from '../shared/units.ts'

function eventBus<T>() {
  const listeners = new Map<keyof T,Set<(data:never)=>void>>()
  return {
    on<K extends keyof T>(key: K, fn: (data:T[K])=>void) {
      const group = listeners.get(key) ?? new Set()
      listeners.set(key,group)
      group.add(fn)
      return () => {group.delete(fn)}
    },
    emit<K extends keyof T>(key: K, data: T[K]) {
      listeners.get(key)?.forEach(fn=>fn(data as never))
    }
  }
}

export function createGame(course:Course, golfer:Golfer, index=0, weather:Weather={wind:{x:0,z:0}},
  clock: () => number = () => performance.now()) {
  const hole = course.holes[index]
  golfer=fitGolfer(golfer)
  let bag = golfer.clubs
  let putting:PuttingSettings={stimp:DEFAULT_STIMP,autoTapIn:false}
  if(!hole || !bag.length) throw new Error('A playable hole and a non-empty bag are required')
  function address(ball:GolfBall,previous?:SwingConditions) {
    const shot=recommend(ball,hole,bag)
    const conditions:SwingConditions={manualWind:previous?.manualWind,unevenLies:previous?.unevenLies,
      fatigue:previous?.fatigue??0,pressure:previous?.pressure??0,shotType:'auto'}
    const left=distance(ball.position,hole.pin)
    if(ball.surface==='sand' && left<45) {
      const wedge=selectClub(bag,'explosion',bag.find(c=>c.id===shot.clubId)!)
      if(wedge?.kind==='wedge') {
        shot.clubId=wedge.id
        shot.type='explosion'
      }
    } else if(left<24 && bag.find(c=>c.id===shot.clubId)?.kind==='wedge') shot.type='chip'
    const isPutt=bag.find(c=>c.id===shot.clubId)?.kind==='putter'
    const target=isPutt?left+.16:shot.type?left:undefined
    return {conditions,...addressPlan({ball,hole,golfer,weather,conditions,shot,putting},target)}
  }
  const initial = (previous?:SwingConditions):GameState => {
    const ball = atRest(hole,hole.tee)
    return {course,hole,weather,golfer,ball,putting,...address(ball,previous),strokes:0,phase:'ready'}
  }
  const store = createStore<GameState>(()=>initial())
  const events = eventBus<GameEvents>()
  let path:Path|undefined
  let elapsed=0, frame=0
  let lastPress = -Infinity
  const canEdit = (s: GameState) => s.phase==='ready' && s.swing.stage==='idle'
  const clubLength = () => Math.max(...bag.map(c=>c.kind==='putter'?0:c.length ?? 0)) || 45.5*.0254
  function updateGolfer(next:Golfer) {
    const s=store.getState()
    if(!canEdit(s) || !next.clubs.length || next.id!==golfer.id) return false
    golfer=fitGolfer(next)
    bag=golfer.clubs
    store.setState({golfer,...address(s.ball,s.conditions)})
    return true
  }
  function dropOptions() {
    const s=store.getState()
    if(course.practiceRange || !canEdit(s) || !s.lastShot || s.drop) return []
    const {position:p}=s.ball
    if(s.lastShot.relief) return s.lastShot.relief.options
    const ground=hole.terrain.sample(p.x,p.z)
    if(penalty(ground)) return []
    return drops(hole,'unplayable',p,s.lastShot.start,clubLength())
  }
  function takeDrop(index:number) {
    const drop=dropOptions()[index]
    if(!Number.isInteger(index) || !drop) return false
    const s=store.getState()
    const ball=atRest(hole,drop.position)
    // A mandatory hazard penalty has already been charged at settlement.
    const strokes=s.strokes+drop.penalty-(s.lastShot?.penalty ?? 0)
    store.setState({ball,drop,strokes,...address(ball,s.conditions)})
    return true
  }
  function setHandedness(handedness: 'left' | 'right') {
    if (!canEdit(store.getState()) || !['left','right'].includes(handedness)) return false
    golfer = {...golfer,handedness}
    const s=store.getState()
    store.setState({golfer,...plan({...s,golfer})})
    return true
  }
  function setConditions(patch:Partial<SwingConditions>) {
    const s = store.getState()
    if (!canEdit(s)) return false
    const conditions = {...s.conditions,...patch}
    if([conditions.manualWind,conditions.unevenLies].some(v=>v!==undefined&&typeof v!=='boolean'))return false
    if (![conditions.pressure,conditions.fatigue].every(Number.isFinite) ||
        !['auto','full',...shotTypes].includes(conditions.shotType)) return false
    conditions.pressure = clamp(conditions.pressure,0,1)
    conditions.fatigue = clamp(conditions.fatigue,0,1)
    if(patch.shotType) return changeType(['full','auto'].includes(patch.shotType)?'normal':
      patch.shotType as ShotType,conditions)
    // Recompute the starting recommendation before the first manual-wind preview.
    if(patch.manualWind && s.conditions.manualWind===undefined && !s.strokes)
      store.setState(address(s.ball,conditions))
    else store.setState({conditions,...plan({...s,conditions})})
    return true
  }
  function changeType(type:ShotType,settings?:SwingConditions) {
    const s=store.getState()
    if(!canEdit(s) || !shotTypes.includes(type)) return false
    const current=bag.find(c=>c.id===s.shot.clubId)!
    const club=settings && current.kind!=='putter' && type!=='putt' ? current : selectClub(bag,type,current)
    if(!club || (type!=='putt' && club.kind==='putter')) return false
    const shot={...s.shot,type,clubId:club.id,power:1}
    const conditions={...settings??s.conditions,shotType:type}
    const setup={...s,shot,conditions}
    const left=distance(s.ball.position,hole.pin)
    const full=plan(setup)
    const target=left+(type==='putt'?.16:0)
    store.setState({conditions,...(target<full.estimate.total?plan(setup,target):full)})
    return true
  }
  function cycleShot() {
    const current=store.getState().swing.shotType
    return changeType(shotTypes[(shotTypes.indexOf(current)+1)%shotTypes.length])
  }
  function targetDistance(meters:number, basis:'total'|'carry'='total') {
    const s=store.getState()
    if(!canEdit(s) || !Number.isFinite(meters)) return false
    store.setState(plan(s,clamp(meters,.05,500),basis))
    return true
  }
  function setPutting(patch:Partial<PuttingSettings>) {
    const s=store.getState()
    const next={...putting,...patch}
    if(!canEdit(s) || !Number.isFinite(next.stimp) || typeof next.autoTapIn!=='boolean') return false
    putting={...next,stimp:clamp(next.stimp,8,14)}
    const target=s.swing.shotType==='putt'?s.estimate.targetDistance:undefined
    store.setState({putting,...plan({...s,putting},target)})
    autoPutt()
    return true
  }
  function resetAim() {
    const s=store.getState()
    return configure({bearing:bearing(s.ball.position,hole.pin),shape:0,trajectory:0,backspin:0})
  }
  function configure(patch:Partial<ShotInput>) {
    const s = store.getState()
    if(!canEdit(s)) return false
    // Hand, pace scale and green speed are derived from the round, never
    // controlled by arbitrary values sent by an input adapter.
    const shot = {...s.shot,...patch,puttRange:s.shot.puttRange}
    if(patch.type!==undefined && !shotTypes.includes(patch.type)) return false
    if(patch.type!==undefined && patch.clubId===undefined) {
      const current=bag.find(c=>c.id===s.shot.clubId)!
      const selected=selectClub(bag,patch.type,current)
      if(!selected) return false
      shot.clubId=selected.id
    }
    const club=bag.find(c=>c.id===shot.clubId)
    if(!club || ![shot.bearing,shot.power,shot.timing??0,shot.shape??0,shot.trajectory??0,
      shot.backspin??0].every(Number.isFinite)) return false
    if(patch.type!==undefined && (patch.type==='putt')!==(club.kind==='putter')) return false
    if(club.kind==='putter') shot.type='putt'
    else if(shot.type==='putt') shot.type='normal'
    const conditions={...s.conditions,shotType:shot.type??'normal'}
    for(const key of ['shape','trajectory','backspin'] as const) shot[key]=clamp(shot[key]??0,-1,1)
    if(patch.power!==undefined) shot.power = clamp(shot.power,0.01,MAX_POWER)
    shot.timing = clamp(shot.timing??0,-1,1)
    const target=club.kind==='putter' && s.shot.clubId!==club.id && patch.power===undefined
      ?distance(s.ball.position,hole.pin)+.16:undefined
    store.setState({conditions,...plan({...s,shot,conditions},target)})
    return true
  }
  // Direct shots remain available for non-interactive simulations.
  function hit(timing=0) {
    if(!configure({timing})) return false
    const {shot,swing} = store.getState()
    return launch(shot,swing)
  }
  function autoPutt() {
    const s=store.getState()
    if(!putting.autoTapIn || !canEdit(s) || s.ball.surface!=='green' ||
        distance(s.ball.position,hole.pin)>2*FOOT || s.swing.shotType!=='putt') return
    const setup=address(s.ball,s.conditions)
    launch(setup.shot,setup.swing,true)
  }
  function launch(shot:ShotInput,swing:SwingMeter,tapIn=false) {
    const {ball,strokes,conditions} = store.getState()
    const club = bag.find(c=>c.id===shot.clubId)!
    const active = simulate(hole,ball,club,shot,weather,swing.strike,clubLength(),false,conditions.unevenLies)
    if(tapIn && !active.result.holed) return false
    // Show the same measured curve in flight and on the final shot card.
    if(swing.strike && active.result.strike!==swing.strike) swing={...swing,strike:active.result.strike}
    if(tapIn) active.result.tapIn=true
    path = active
    elapsed=frame=0
    store.setState({phase:'moving',strokes:strokes+1,shot,swing,drop:undefined})
    const strike = swing.strike
    if(strike && path===active) events.emit('impact',{...swing,strike})
    if(path===active) events.emit('shotStarted',shot)
    if(strike && path===active) events.emit('followThrough',{...swing,strike})
    return true
  }
  function swingClick() {
    const s = store.getState()
    const now = clock()
    if (s.phase!=='ready' || !Number.isFinite(now) || now-lastPress<MIN_PRESS_MS) return false
    lastPress = now
    const sample = sampleSwing(s,s.swing,now)
    if (sample.stage==='idle') {
      const swing:SwingMeter = {...meter(s,0),stage:'backswing',startedAtMs:now}
      store.setState({swing})
      events.emit('backswing',swing)
      return true
    }
    if (sample.stage==='backswing') {
      const swing:SwingMeter = {...sample,stage:'downswing',lockedAtMs:now,
        impactAtMs:now+sample.downswingMs,errorMs:-sample.downswingMs}
      store.setState({swing})
      events.emit('downswing',swing)
      return true
    }
    if (sample.stage!=='downswing') return false
    const club = bag.find(c=>c.id===s.shot.clubId)!
    const strike = resolveStrike(club,s.ball.surface,s.shot.bearing,
      golfer.handedness ?? 'right',sample,sample.errorMs!,
      hole.terrain.sample(s.ball.position.x,s.ball.position.z),weather,s.shot)
    const shot = {...s.shot,power:sample.power,timing:clamp(strike.errorMs/sample.windowsMs.poor,-1,1)}
    return launch(shot,{...sample,stage:'followThrough',strike})
  }
  function cancelSwing() {
    const s = store.getState()
    if (s.phase!=='ready' || s.swing.stage==='idle') return false
    store.setState({swing:meter(s)})
    events.emit('swingCancelled',s.swing)
    return true
  }
  function advance(seconds:number) {
    const s = store.getState()
    if (s.swing.stage==='backswing' || s.swing.stage==='downswing') {
      store.setState({swing:sampleSwing(s,s.swing,clock())})
      return
    }
    if(!path || seconds<=0 || !Number.isFinite(seconds)) return
    const active = path
    elapsed += seconds
    const next = Math.min(Math.floor(elapsed/STEP),active.frames.length-1)
    if(next===frame) return
    const landed = frame<active.landing && next>=active.landing
    frame = next
    if(landed) events.emit('landed',active.frames[active.landing])
    if(path!==active) return
    if(frame<active.frames.length-1) {
      store.setState({ball:active.frames[frame]})
      return
    }
    path=undefined
    const {result} = active
    if(course.practiceRange){
      const ball=atRest(hole,hole.tee)
      const shot={...s.shot,timing:0}
      store.setState({phase:'ready',ball,lastShot:result,...plan({...s,ball,shot})})
      events.emit('shotEnded',result)
      return
    }
    const strokes = store.getState().strokes+result.penalty
    store.setState({
      strokes, ball:result.end, lastShot:result,
      phase:result.holed?'complete':'ready',
      ...address(result.end,s.conditions)
    })
    events.emit('shotEnded',result)
    if(result.holed) events.emit('holeCompleted',{courseId:course.id,holeId:hole.id,strokes,par:hole.par})
    else if(store.getState().lastShot===result) autoPutt()
  }
  function restart() {
    path=undefined
    lastPress=-Infinity
    store.setState(initial(store.getState().conditions),true)
    events.emit('restarted',{holeId:hole.id})
  }
  return {
    store:{getState:store.getState,getInitialState:store.getInitialState,subscribe:store.subscribe},
    on:events.on, configure, setConditions, setHandedness, updateGolfer, dropOptions, takeDrop,
    changeType,cycleShot,targetDistance,resetAim,setPutting,
    readGreen:(point:Point)=>readGreen(hole.terrain,point,weather,putting.stimp),
    greenGrid:(center:Point=hole.pin,radius?:number,spacing?:number)=>
      greenGrid(hole.terrain,center,weather,putting.stimp,radius,spacing),
    swingClick, cancelSwing, hit, advance, restart
  }
}
export type Game = ReturnType<typeof createGame>
