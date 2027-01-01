import { MAX_POWER, MIN_PRESS_MS } from '../gameplay/swing.ts'
import { useEffect } from 'react'
import type { Game } from '../engine/game.ts'
import type { GameState } from '../shared/index.ts'
import { bearing, DEG, display, distance, FOOT, YARD } from '../shared/units.ts'

function change(game: Game, action: 'club' | 'aim' | 'power', dir: number) {
  const { golfer, shot, estimate } = game.store.getState()
  const bag = golfer.clubs
  const i = bag.findIndex(c => c.id === shot.clubId)
  if (action === 'club') return game.configure({ clubId: bag[(i+dir+bag.length)%bag.length].id })
  if (action === 'power') return game.targetDistance(estimate.targetDistance+dir*(bag[i].kind==='putter'?FOOT/2:YARD))
  return game.configure({ bearing: shot.bearing + dir * (bag[i].kind === 'putter' ? .25 : .5) * DEG })
}

export function useKeys(game: Game, blocked: boolean) {
  useEffect(() => {
    if (blocked) return
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || game.store.getState().phase !== 'ready' ||
          document.querySelector('dialog[open]') || e.target instanceof HTMLSelectElement) return
      if (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow')) return
      switch (e.code) {
        case 'KeyC': if(!e.repeat) game.cycleShot(); break
        case 'KeyR': if(!e.repeat) game.resetAim(); break
        case 'KeyZ': case 'KeyX': {
          const {shot,swing}=game.store.getState()
          if(swing.shotType!=='putt')game.configure({shape:Math.round((shot.shape??0)*10+(e.code==='KeyX'?1:-1))/10})
          break
        }
        case 'KeyA': case 'ArrowLeft': change(game,'aim',-1); break
        case 'KeyD': case 'ArrowRight': change(game,'aim',1); break
        case 'KeyQ': if (!e.repeat) change(game,'club',-1); break
        case 'KeyE': if (!e.repeat) change(game,'club',1); break
        case 'KeyW': case 'ArrowUp': change(game,'power',1); break
        case 'KeyS': case 'ArrowDown': change(game,'power',-1); break
        default: return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown',key)
    return () => {
      window.removeEventListener('keydown',key)
    }
  }, [game,blocked])
}

export function Controls({ game, state }: { game: Game; state: GameState }) {
  const { golfer, shot, swing, hole, ball } = state
  const club = golfer.clubs.find(c => c.id === shot.clubId)!
  const putt = club.kind === 'putter'
  const pin = bearing(ball.position,hole.pin)
  const diff = shot.bearing - pin
  const aim = Math.atan2(Math.sin(diff),Math.cos(diff))/DEG
  const elevation = Math.round((hole.terrain.sample(hole.pin.x,hole.pin.z).height -
    hole.terrain.sample(ball.position.x,ball.position.z).height)/FOOT)
  const locked = swing.stage !== 'idle'
  const arrow = (mode: 'aim' | 'club', dir: number, label: string) =>
    <button aria-label={label} title={label} disabled={locked} onClick={() => change(game,mode,dir)}>
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <path d="M7 3l7 7-7 7" transform={dir<0 ? 'rotate(180 10 10)' : undefined} stroke="currentColor" strokeWidth="2" fill="none"/>
      </svg>
    </button>

  return <section className="controls plate">
    <div className="setup">
      <div className="club">
        {arrow('club',-1,'Previous club (Q)')}
        <div><strong>{club.name}</strong><span>{putt ? 'Roll' : 'Carry'} · {display(putt?state.estimate.total:state.estimate.carry,putt)}</span></div>
        {arrow('club',1,'Next club (E)')}
      </div>
      <div><small>To pin</small><b>{display(distance(ball.position,hole.pin))}</b>
        <span>{elevation ? (elevation>0 ? '+' : '')+elevation+' ft' : 'Level'}</span></div>
      <div><small>Lie</small><b>{ball.surface}</b></div>
      <div><small>Shot</small><b>{swing.shotType}</b><span>{!shot.shape?'Straight':shot.shape<0?'Draw':'Fade'}</span></div>
    </div>
    <div className="adjust">
      {locked ? <button className="cancel" onClick={game.cancelSwing}>Cancel swing · Esc</button> : <>
        {arrow('aim',-1,'Aim left')}
        <button title="Aim at flag" aria-label="Aim at flag" onClick={() => game.configure({bearing:pin})}>
          <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="10" cy="10" r="7"/><path d="M10 0v6m0 8v6M0 10h6m8 0h6"/>
          </svg>
          {Math.abs(aim)<.01 ? 'Aim' : Math.abs(aim).toFixed(2)+'° '+(aim<0?'L':'R')}
        </button>
        {arrow('aim',1,'Aim right')}
        <label>Target <input type="range" min={Math.ceil(100*MIN_PRESS_MS*MAX_POWER/swing.backswingMs)}
          max={Math.round(100*MAX_POWER)} aria-label="Target power" onPointerUp={e => e.currentTarget.blur()}
          value={Math.round(shot.power*100)} onChange={e => game.configure({power:+e.target.value/100})}/>
          <b>{Math.round(shot.power*100)}%</b></label>
      </>}
    </div>
  </section>
}
