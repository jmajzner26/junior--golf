import { useEffect, useRef } from 'react'
import { layout } from '../data/fields.ts'
import type { EventSpec } from '../data/career.ts'
import type { GameState, Hole } from '../shared/index.ts'
import { resultName, signed, totals, type Scores } from '../career/round.ts'
import { Feedback } from './Telemetry.tsx'

export interface RoundCard {spec:EventSpec;scores:number[]}
function Nine({ holes, scores, label }: { holes: readonly Hole[]; scores: Scores; label: string }) {
  const total = totals(holes, scores)
  return <table aria-label={label}>
    <thead><tr><th>Hole</th>{holes.map(h => <th key={h.id}>{h.number}</th>)}<th>{label}</th></tr></thead>
    <tbody>
      <tr><th>Par</th>{holes.map(h => <td key={h.id}>{h.par}</td>)}<td>{total.par}</td></tr>
      <tr><th>Score</th>{holes.map(h => {
        const n = scores[h.id]
        if (n === undefined) return <td key={h.id}>–</td>
        const delta = n - h.par
        return <td key={h.id}><span title={resultName(n,h.par)}
          className={`mark ${delta < 0 ? 'under' : delta > 0 ? 'over' : ''} ${Math.abs(delta) >= 2 ? 'double' : ''}`}>{n}</span></td>
      })}<td>{total.strokes || '–'}</td></tr>
    </tbody>
  </table>
}

export function Scorecard({ state, scores, close, next, best, careerRound, continuing, round, saveWarning }: {
  saveWarning?: boolean
  round?: RoundCard
  continuing?: boolean
  careerRound?: boolean
  state: GameState; scores: Scores; close: () => void; next: () => void; best?: number | null
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const { course, hole, golfer, phase, strokes, lastShot } = state
  const complete = phase === 'complete'
  let holes=course.holes
  if(round){
    const index=Math.max(0,round.scores.length-Number(complete))
    const start=Math.floor(index/18)*18
    const card:Record<string,number>={}
    holes=Array.from({length:Math.min(18,round.spec.holes-start)},(_,i)=>{
      const h=layout(round.spec,start+i),id=String(start+i)
      card[id]=round.scores[start+i]
      return {...hole,id,number:h.number,par:h.par}
    })
    scores=card
  }
  const total = totals(holes, scores)
  return <dialog className="scorecard plate" ref={ref} onCancel={close} aria-label="Scorecard">
    <header>
      <div><small>{course.name} · Hole {hole.number}</small>
        <h2>{complete ? resultName(strokes,hole.par) : 'Scorecard'}</h2></div>
      <button aria-label="Close scorecard" onClick={close}>×</button>
    </header>
    <div className="round-line"><b>{golfer.name}</b>
      <span>{total.strokes} strokes &nbsp; · &nbsp; {signed(total.relative)}</span></div>
    <Nine holes={holes.slice(0,9)} scores={scores} label={holes.length < 9 ? 'Total' : 'Out'}/>
    {holes.length > 9 && <Nine holes={holes.slice(9,18)} scores={scores} label="In"/>}
    {lastShot && <Feedback result={lastShot} pin={hole.pin}/>}
    <footer>
      <span>{saveWarning ? 'Autosave failed · Keep this tab open' : best === null ? 'Practice save unavailable' : best ? 'Hole best · ' + best : ''}</span>
      <button className="primary" onClick={complete ? next : close}>
        {complete ? continuing ? 'Next hole' : careerRound ? 'Return to career' : holes.indexOf(hole) < holes.length - 1 ? 'Next hole' : 'Play again' : 'Resume'}
      </button>
    </footer>
  </dialog>
}
