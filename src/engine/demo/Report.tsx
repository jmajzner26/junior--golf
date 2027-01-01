import { useRef } from 'react'
import type { Game } from '../game.ts'
import type { ShotResult } from '../../shared/index.ts'
import { DEG, display, distance } from '../../shared/units.ts'

const methods={replay:'Replay previous stroke',lateral:'Lateral',backOnLine:'Back on the line',outsideBunker:'Outside bunker'}
export function Report({game,result}:{game:Game;result:ShotResult}) {
  const modal=useRef<HTMLDialogElement>(null)
  const {hole,drop,ball}=game.store.getState()
  const {carry,distance:total,apex,lateralMiss,launchAngle,landingAngle,spinRate,ballSpeed,relief}=result
  const stats=[
    ['Carry',display(carry)],['Total',display(total)],
    ['Apex',display(apex,true)],['Lateral miss',Math.abs(lateralMiss)<.03?'Center':
      display(Math.abs(lateralMiss))+(lateralMiss>0?' R':' L')],
    ['Launch',(launchAngle/DEG).toFixed(1)+'°'],['Landing',(landingAngle/DEG).toFixed(1)+'°'],
    ['Ball speed',Math.round(ballSpeed/.44704)+' mph'],['Spin',Math.round(spinRate)+' rpm']
  ]
  const options=game.dropOptions()
  const label=relief?.reason==='out'?'Out of bounds':relief?relief.reason+' penalty area':result.strike?.flyer?'Flyer':result.treeHits?'Tree contact':'Last shot'
  return <aside className="shot-report glass">
    <small>{label} {drop || result.penalty?' · +'+(drop?.penalty ?? result.penalty):''}</small>
    <dl>{stats.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    {options.length>0 && relief?.reason!=='out' && <button onClick={()=>modal.current?.showModal()}>
      {result.penalty?'Change drop':relief?'Take relief':'Declare unplayable'}
    </button>}
    <dialog ref={modal} className="glass">
      <h3>{relief?'Penalty relief':'Declare unplayable'}</h3>
      <p>{result.penalty?'One penalty stroke already counted.':'Select a spot to take relief.'}</p>
      {options.map((o,i)=><button key={i} onClick={()=>{modal.current?.close();game.takeDrop(i)}}>
        {methods[o.method]} {o.method==='lateral'?i+1:''}
        <span>{display(distance(o.position,hole.pin))} left · +{o.penalty}</span>
      </button>)}
      <button onClick={()=>modal.current?.close()}>Keep current spot · {display(distance(ball.position,hole.pin))}</button>
    </dialog>
  </aside>
}
