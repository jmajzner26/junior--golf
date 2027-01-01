import type { SwingMeter } from '../shared/index.ts'
import { DEG, clamp } from '../shared/units.ts'
import { MAX_POWER } from '../gameplay/swing.ts'

const percent = (n: number) => Math.round(n * 100) + '%'
const angle = (value: number) => -80 + 200 * value / MAX_POWER
function arc(start: number, end: number, r = 94) {
  const point = (a: number) => [r * Math.sin(a * DEG), -r * Math.cos(a * DEG)].join(' ')
  return `M${point(start)} A${r} ${r} 0 ${end-start > 180 ? 1 : 0} 1 ${point(end)}`
}

export function SwingDial({ swing, target, press }: {
  swing: SwingMeter; target: number; press: () => void
}) {
  const { stage, cursor, windowsMs, power, errorMs } = swing
  const down = stage === 'downswing'
  const idle = stage === 'idle'
  const label = idle ? (swing.shotType === 'putt' ? 'Putt' : 'Swing') : down ? 'Strike' : 'Set power'
  // Scale the timing inset in milliseconds so even a short putt has a legible window.
  const timing = (ms: number) => {
    const extra = Math.abs(ms) - windowsMs.poor
    if (extra <= 0) return ms / windowsMs.poor * 48
    return Math.sign(ms) * (48 + 62 * Math.min(1,extra / (swing.downswingMs - windowsMs.poor)))
  }
  const zones = [[down ? 110 : 60, '#ef665d'], [48, '#ff994b'], [timing(windowsMs.good), '#ffda61'],
    [timing(windowsMs.excellent), '#4bc28a'], [timing(windowsMs.perfect), '#baffc4']] as const
  return <section className="swing-dial plate" aria-label="Three-click swing">
    <svg viewBox="-120 -117 240 180" aria-label={`${label}, ${percent(power)}, target ${percent(target)}`}>
      <g fill="none" strokeWidth="10">
        <path d={arc(-120,120)} stroke="#344859"/>
        <path d={arc(-80,angle(clamp(cursor,0,MAX_POWER)))} stroke="#60d8ac"/>
        <path d={arc(angle(1),120)} stroke="#ef8051"/>
        {Array.from({length:12},(_,i) =>
          <path key={i} transform={`rotate(${angle(i/10)})`} d={i%5 ? 'M0-102v-4' : 'M0-102v-9'} stroke="white" strokeWidth="1.5"/>)}
        <path d="M0-101v14" transform="rotate(-80)" stroke="#9dffc0" strokeWidth="5"/>
        <path transform={`rotate(${angle(target)})`} d="M-6-112h12L0-102z M0-100v12" stroke="#ffdb85" strokeWidth="2" fill="#ffdb85"/>
        <path transform={`rotate(${angle(clamp(cursor,-.22,MAX_POWER))})`} d="M0-110v30" stroke="#091c2e" strokeWidth="7"/>
        <path transform={`rotate(${angle(clamp(cursor,-.22,MAX_POWER))})`} d="M0-110v30" stroke="white" strokeWidth="4"/>
        {zones.map(([a,c]) => <path key={c} d={arc(-a,a,76)} stroke={c} strokeWidth="7"/>)}
        <path d="M0-83v14" stroke="white" strokeWidth="1.5"/>
        {down && <path transform={`rotate(${timing(errorMs ?? -swing.downswingMs)})`} d="M0-86v21" stroke="white" strokeWidth="4"/>}
      </g>
      <g textAnchor="middle" fill="white" fontWeight="700">
        <text y="-43" fontSize="11" letterSpacing="1.3">{down ? 'IMPACT' : 'POWER'}</text>
        <text y="-8" fontSize="33">{percent(idle ? 0 : power)}</text>
        <text y="14" fontSize="13" fill="#ffdb85">Target {percent(target)}</text>
        <text y="39" fontSize="12" fill="#d9e5ea">{down ? 'Hit center' : idle ? '1 / 3' : swing.band}</text>
        <text x="84" y="61" fontSize="10" fill="#ffa87b">MAX</text>
      </g>
    </svg>
    <button className="primary" aria-keyshortcuts="Space" data-swing="" onClick={e => { if (!e.detail) press() }}>{label} <kbd>Space</kbd></button>
  </section>
}
