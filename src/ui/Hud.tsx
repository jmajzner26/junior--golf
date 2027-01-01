import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { createGame, type Game } from '../engine/game.ts'
import { bestScore } from '../engine/records.ts'
import { mountView as demoView } from '../engine/demo/view.ts'
import { display, distance } from '../shared/units.ts'
import { type Scores, record, signed, totals } from '../career/round.ts'
import { Controls, useKeys } from './Controls.tsx'
import { HoleMap } from './HoleMap.tsx'
import { SwingDial } from './SwingDial.tsx'
import { Conditions, Feedback } from './Telemetry.tsx'
import { Scorecard } from './Scorecard.tsx'
import './hud.css'

interface HudProps {
  game: Game
  mountView?: typeof demoView
  position?: number | string
}

export function Hud({ game: initial, mountView = demoView, position }: HudProps) {
  const [game,setGame] = useState(initial)
  const [scores,setScores] = useState<Scores>({})
  const [card,setCard] = useState(false)
  const [error,setError] = useState(false)
  const [best,setBest] = useState<number | null>()
  const host = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const state = useStore(game.store)
  const { course,hole,ball,golfer,weather,tournament,phase,shot,strokes,swing,lastShot } = state
  const idle = swing.stage === 'idle'
  const complete = phase === 'complete'
  const left = display(distance(ball.position,hole.pin))
  const relative = totals(course.holes,scores).relative

  useKeys(game,card || error)
  useEffect(() => {
    setGame(initial)
    setScores({})
    setCard(false)
  }, [initial])
  useEffect(() => {
    try { return mountView(game,host.current!,label.current!) }
    catch (err) { console.error(err); setError(true) }
  }, [game,mountView])
  useEffect(() => {
    let live = true
    let revision = 0
    function save(n?: number) {
      if (tournament) return
      const id = ++revision
      bestScore(course.id+'/'+hole.id,n).then(value => {
        if (live && id === revision) setBest(value)
      }).catch(() => { if (live && id === revision) setBest(null) })
    }
    setBest(undefined)
    save()
    const done = game.on('holeCompleted',result => {
      setScores(prev => record(prev,result))
      setCard(true)
      save(result.strokes)
    })
    const reset = game.on('restarted',() => {
      setCard(false)
      setScores(prev => ({...prev,[hole.id]:undefined}))
    })
    return () => { live = false; done(); reset() }
  }, [game,course,hole,tournament])

  function next() {
    const index = (course.holes.indexOf(hole)+1) % course.holes.length
    setCard(false)
    if (!index) setScores({})
    if (course.holes.length === 1) game.restart()
    else setGame(createGame(course,golfer,index,weather))
  }

  return <main className="d1">
    <div className="course-scene" ref={host} onPointerDown={e => {
      if (e.button === 0 && e.isPrimary && !card) game.swingClick()
    }}/>
    <div className="pin-tag plate" ref={label}><i/> {left}</div>
    {error ? <div role="alert" className="plate">Enable WebGL 2 and reload to play.</div> : <>
      <button className="scorebug plate" aria-label="Open scorecard" title="Scorecard"
        disabled={!idle} onClick={() => setCard(true)}>
        <span className="event"><em>ROAD TO <b>D1</b></em><span>{tournament?.name ?? course.name}</span>
          <svg viewBox="0 0 20 16" width="17" height="14" stroke="currentColor" fill="none" strokeWidth="1.5">
            <path d="M1 1h18v14H1zM1 6h18M1 11h18M8 6v9M14 6v9"/>
          </svg></span>
        <span className="player"><small>{position ?? (tournament ? 'Pos —' : 'Practice')}</small>
          <strong>{golfer.name}</strong><b>{signed(relative)}</b></span>
        <span className="hole-line"><span>Hole <b>{String(hole.number).padStart(2,'0')}</b></span>
          <span>Par <b>{hole.par}</b></span><span>{display(hole.length,false)}</span>
          <span>{complete ? 'Final' : 'Shot'} <b>{strokes + Number(phase==='ready')}</b></span></span>
      </button>
      <Conditions weather={weather} heading={shot.bearing}/>
      <button className="restart plate" title="Restart hole" aria-label="Restart hole" onClick={game.restart}>
        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" strokeWidth="2">
          <path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>
        </svg>
      </button>
      <HoleMap {...state}/>
      {phase === 'ready' && <>
        <Controls state={state} game={game}/>
        <SwingDial swing={swing} target={shot.power} press={game.swingClick}/>
        {idle && lastShot && <div className="last-shot plate" key={strokes}>
          <Feedback result={lastShot} pin={hole.pin}/>
        </div>}
      </>}
      {phase === 'moving' && <div className="live-shot plate" role="status">
        <b>{swing.strike?.grade} · {swing.strike?.shape}</b>
        {ball.motion === 'roll' ? 'Rolling' : 'In flight'} · {left} to pin
      </div>}
      {complete && !card && <button className="live-shot primary" onClick={() => setCard(true)}>View scorecard</button>}
      {card && <Scorecard state={state} scores={scores} best={best} next={next} close={() => setCard(false)}/>}
    </>}
  </main>
}
