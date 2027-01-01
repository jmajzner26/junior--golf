import { createStore } from 'zustand/vanilla'
import { recommend } from '../gameplay/setup.ts'
import { meter, MIN_PRESS_MS, sampleSwing } from '../gameplay/swing.ts'
import { resolveStrike } from '../physics/strike.ts'
import { atRest, simulate, STEP } from '../physics/shot.ts'
import type { Path } from '../physics/shot.ts'
import type { Course, GameEvents, GameState, Golfer, ShotInput, SwingConditions, SwingMeter, Weather } from '../shared/index.ts'
import { clamp } from '../shared/units.ts'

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
  const bag = golfer.clubs
  if(!hole || !bag.length) throw new Error('A playable hole and a non-empty bag are required')
  const initial = ():GameState => {
    const ball = atRest(hole,hole.tee)
    const shot = recommend(ball,hole,bag)
    const conditions: SwingConditions = {fatigue:0, pressure:0, shotType:'auto'}
    const setup = {course,hole,weather,golfer,ball,shot,conditions}
    return {...setup,strokes:0,phase:'ready',swing:meter(setup)}
  }
  const store = createStore<GameState>(initial)
  const events = eventBus<GameEvents>()
  let path:Path|undefined
  let elapsed=0, frame=0
  let lastPress = -Infinity
  const canEdit = (s: GameState) => s.phase==='ready' && s.swing.stage==='idle'
  function setHandedness(handedness: 'left' | 'right') {
    if (!canEdit(store.getState()) || !['left','right'].includes(handedness)) return false
    golfer = {...golfer,handedness}
    store.setState({golfer})
    return true
  }
  function setConditions(patch:Partial<SwingConditions>) {
    const s = store.getState()
    if (!canEdit(s)) return false
    const conditions = {...s.conditions,...patch}
    if (![conditions.pressure,conditions.fatigue].every(Number.isFinite) ||
        !['auto','full','pitch','chip','putt'].includes(conditions.shotType)) return false
    conditions.pressure = clamp(conditions.pressure,0,1)
    conditions.fatigue = clamp(conditions.fatigue,0,1)
    store.setState({conditions,swing:meter({...s,conditions})})
    return true
  }
  function configure(patch:Partial<ShotInput>) {
    const s = store.getState()
    if(!canEdit(s)) return false
    const shot = {...s.shot,...patch}
    if(!bag.some(c=>c.id===shot.clubId) || ![shot.bearing,shot.power,shot.timing??0].every(Number.isFinite)) return false
    shot.power = clamp(shot.power,0.01,1)
    shot.timing = clamp(shot.timing??0,-1,1)
    store.setState({shot,swing:meter({...s,shot})})
    return true
  }
  // Direct shots remain available for non-interactive simulations.
  function hit(timing=0) {
    if(!configure({timing})) return false
    const {shot,swing} = store.getState()
    return launch(shot,swing)
  }
  function launch(shot:ShotInput,swing:SwingMeter) {
    const {ball,strokes} = store.getState()
    const club = bag.find(c=>c.id===shot.clubId)!
    const active = simulate(hole,ball,club,shot,weather,swing.strike)
    path = active
    elapsed=frame=0
    store.setState({phase:'moving',strokes:strokes+1,shot,swing})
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
      golfer.handedness ?? 'right',sample,sample.errorMs!)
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
    const strokes = store.getState().strokes+result.penalty
    const shot = recommend(result.end,hole,bag)
    store.setState({
      strokes, ball:result.end, lastShot:result,
      phase:result.holed?'complete':'ready',
      shot,swing:meter({...s,ball:result.end,shot})
    })
    events.emit('shotEnded',result)
    if(result.holed) events.emit('holeCompleted',{courseId:course.id,holeId:hole.id,strokes,par:hole.par})
  }
  function restart() {
    path=undefined
    lastPress=-Infinity
    store.setState(initial(),true)
    events.emit('restarted',{holeId:hole.id})
  }
  return {
    store:{getState:store.getState,getInitialState:store.getInitialState,subscribe:store.subscribe},
    on:events.on, configure, setConditions, setHandedness, swingClick, cancelSwing, hit, advance, restart
  }
}
export type Game = ReturnType<typeof createGame>
