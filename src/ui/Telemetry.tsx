import type { Point, ShotResult, Weather } from '../shared/index.ts'
import { DEG, display, distance } from '../shared/units.ts'

const mph = (speed: number) => Math.round(speed / .44704) + ' mph'

export function Conditions({ weather, heading }: { weather: Weather; heading: number }) {
  const { wind, temperatureC, rain } = weather
  const speed = Math.hypot(wind.x,wind.z)
  const direction = (Math.atan2(wind.x,-wind.z) - heading) / DEG
  return <aside className="conditions plate">
    <svg viewBox="-32 -32 64 64" aria-label={speed ? 'Wind relative to aim' : 'Calm'}>
      <circle r="30" stroke="#ffffff47" fill="none"/>
      {Array.from({length:24}, (_,i) => <path key={i} transform={`rotate(${15*i})`}
        stroke={i%6 ? '#ffffff80' : '#ffdb85'} d={i%6 ? 'M0-28v2' : 'M0-29v6'}/>)}
      {speed ? <path d="M0-21l11 36L0 7l-11 8z" transform={`rotate(${direction})`} fill="#ffdb85"/> :
        <path fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round"
          d="M-14-4H1a4 4 0 1 0-4-4M-15 2H10a4 4 0 1 0-3-7M-9 8H1a3 3 0 1 1-3 3"/>}
    </svg>
    <div><strong>{mph(speed)}</strong>
      <span>{rain ? 'Rain' : 'Clear'} · {temperatureC == null ? '—' : Math.round(32+temperatureC*1.8)+'°F'}</span>
    </div>
  </aside>
}

export function Feedback({ result, pin }: { result: ShotResult; pin: Point }) {
  const { strike, carry, distance: total, end, penalty } = result
  const rpm = strike && 'spinRate' in strike && typeof strike.spinRate === 'number'
    ? strike.spinRate : undefined
  const stats = [
    ['Carry', display(carry)], ['Total', display(total)],
    ['Ball speed', strike && mph(strike.ballSpeed)],
    ['Spin rate', rpm == null ? '— rpm' : Math.round(rpm) + ' rpm'],
    ['Launch', strike && (strike.launchAngle / DEG).toFixed(1)+'°'],
    ['Timing', strike && Math.abs(Math.round(strike.errorMs))+' ms'+
      (Math.abs(strike.errorMs)<.5 ? '' : strike.errorMs<0 ? ' early' : ' late')],
    ['Strike', strike && Math.round(strike.quality*100)+'% · '+strike.contact],
    ['To pin', display(distance(end.position,pin))]
  ]
  return <section className="feedback" role="status">
    <h3>{penalty ? 'Penalty +' + penalty : strike ? strike.grade+' · '+strike.shape : 'Last shot'}</h3>
    <dl>{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl>
  </section>
}
