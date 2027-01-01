import type { GameState, Strike } from '../../shared/index.ts'
import { MAX_POWER } from '../../gameplay/swing.ts'
import { DEG } from '../../shared/units.ts'

const pct = (value: number) => Math.round(100 * value) + '%'
const position = (value: number) => (value + .25) / (MAX_POWER + .25) * 100 + '%'

export function SwingMeterView({state}: {state: GameState}) {
  const { swing, shot } = state
  const { stage, power, cursor, windowsMs, downswingMs } = swing
  const idle = stage === 'idle'
  const returning = stage === 'downswing' || stage === 'followThrough'
  const zone = (ms: number) => position(ms * power / downswingMs)
  const zones = [
    ['#d97852',windowsMs.poor],['#f3be57',windowsMs.good],
    ['#9fd586',windowsMs.excellent],['#d2ff83',windowsMs.perfect]
  ] as const

  return <div className="swing-meter" data-swing="" data-stage={stage}>
    <div className="meter-head">
      <small>{idle ? 'Target power' : stage === 'backswing' ? swing.band :
        stage === 'downswing' ? 'Strike at zero' : swing.strike?.grade}</small>
      <b>{pct(power)}</b>
    </div>
    <div className="meter-track" role="meter" aria-label="Swing power"
      aria-valuemin={0} aria-valuemax={110} aria-valuenow={Math.round(power*100)}>
      <div className="scale" style={{left:position(0)}}/>
      {returning && zones.map(([color,ms])=>
        <div key={color} className="zone" style={{left:zone(-ms),right:'calc(100% - '+zone(ms)+')',background:color}}/>)}
      <div className="zero" style={{left:position(0)}}/>
      <div className="goal" style={{left:position(idle || !returning ? shot.power : power)}}/>
      <div className="needle" style={{left:position(cursor)}}/>
    </div>
    <div className="ticks">
      <span style={{left:position(0)}}>0</span>
      <span style={{left:position(.5)}}>50</span>
      <span style={{left:position(.9)}}>90</span>
      <span style={{left:position(1.1)}}>110</span>
    </div>
  </div>
}

export function StrikeFeedback({strike}: {strike: Strike}) {
  const ms = Math.round(Math.abs(strike.errorMs))
  const face = strike.faceAngle / DEG
  const timing = ms === 0 ? 'On time' : ms+' ms '+(strike.errorMs < 0 ? 'early' : 'late')
  const contact = strike.contact === 'center' ? '' : strike.contact + ' '
  return <div className="feedback glass" role="status">
    <b>{strike.grade}</b>
    <span>{timing} · {contact}{strike.shape}</span>
    <span>Face {Math.abs(face).toFixed(1)}°{Math.abs(face) >= .05 ? face<0 ? ' L' : ' R' : ''}</span>
  </div>
}
