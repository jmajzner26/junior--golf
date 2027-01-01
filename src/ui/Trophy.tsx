import {useId} from 'react'
import {date,type Finish} from '../career/season.ts'

type Prize={title:string;week:number;tier:number;place?:number}
const profiles=[
  'M27 22H93Q90 66 60 71Q30 66 27 22Z',
  'M33 16H87L81 53Q78 69 60 69Q42 69 39 53Z',
  'M26 28H94Q90 56 75 59L68 70H52L45 59Q30 56 26 28Z',
  'M30 18H90Q76 40 82 51Q85 70 60 70Q35 70 38 51Q44 40 30 18Z',
  'M31 24H89L72 66L60 73L48 66Z',
  'M38 14H82L77 50L66 73H54L43 50Z',
  'M25 28H95L88 48Q82 63 60 63Q38 63 32 48Z',
  'M34 20H86L78 34C104 68 66 60 60 75C54 60 16 68 42 34Z',
  'M27 17H93L85 49Q81 69 60 72Q39 69 35 49Z'
]
const gems=['#047c77','#2d5691','#973449','#6750a0','#116047','#993d14','#175779','#634529','#183650']
const marks=[
  'M55 53V36L68 40L55 45M52 53H61',
  'M51 49L58 39L62 45L65 41L70 49Z',
  'M60 35L63 41L70 42L65 47L66 53L60 50L54 53L55 47L50 42L57 41Z',
  'M52 40L56 44L60 37L64 44L68 40L66 50H54Z',
  'M60 54V38M60 48Q52 49 52 40Q59 40 60 48M60 44Q60 36 68 36Q68 44 60 44'
]

// The same event identity renders on the schedule, at check-in and after a win.
export function Trophy({title,tier,week,place=1}:Prize){
  const uid='cup'+useId().replace(/[^a-z0-9]/gi,'')
  const seed=Array.from(title).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,week+1)
  const [dark,mid,shine]=place===2?['#45617d','#adc8de','#f7ffff']:place===3?
    ['#823d23','#da8551','#ffddb1']:['#9d5c16','#f0b844','#fff5c4']
  const k=tier%9,shape=(k+week)%9
  const y=[22,16,28,18,24,14,28,20,17][k]
  const x=[27,33,26,30,31,38,25,34,27][k]
  const fill='url(#'+uid+')',accent=gems[seed%gems.length]
  const reach=3+(seed%10)
  return <svg className="prize-art" viewBox="0 0 120 122" role="img" aria-label={title+' '+(place===1?'champion trophy':place===2?'runner-up trophy':'third-place trophy')}>
    <defs><linearGradient id={uid}>
      {[dark,mid,shine,mid,dark,mid,shine,dark].map((c,i)=><stop key={i} offset={[0,.12,.23,.48,.65,.82,.91,1][i]} stopColor={c}/>)}
    </linearGradient></defs>
    <ellipse cx="60" cy="113" rx="39" ry="5" fill="#01111f" opacity=".55"/>
    <path d="M46 62Q60 83 38 87H82Q60 83 74 62Z" fill={fill}/>
    {shape===1?<g>
      <path d="M30 28L66 4 89 31 71 81H47Z" fill={accent} stroke={shine} strokeWidth="2"/>
      <path d="M30 28L66 4 54 30 47 81Z" fill={fill}/>
      <path d="M66 4L89 31 71 81 77 31Z" fill={mid}/>
      <path d="M30 28L53 30 66 4 77 31 89 31M53 30L47 81M77 31L71 81" fill="none" stroke={shine} opacity=".75"/>
      <path d="M47 81L40 68H80L71 81Z" fill={fill}/>
    </g>:shape===2?<g>
      <circle cx="60" cy="43" r="39" fill={fill} stroke={shine}/>
      <circle cx="60" cy="43" r="33" fill={accent} stroke={dark} strokeWidth="2"/>
      <circle cx="60" cy="43" r="30" fill="none" stroke={shine} strokeDasharray="1 4" strokeWidth="3"/>
      <path d="M37 45Q56 36 83 34L70 44 83 51 61 49 38 59 48 47Z" fill={fill}/>
      <path d="M32 87L44 71 48 87M88 87L76 71 72 87" fill={fill}/>
    </g>:shape===4?<g>
      <path d="M34 10L81 79Q87 84 98 75L94 70 84 74 37 8ZM86 10L39 79Q33 84 22 75L26 70 36 74 83 8Z" fill={fill}/>
      <path d="M60 8L72 27 100 29 80 50 85 77 60 64 35 77 40 50 20 29 48 27Z" fill={fill} stroke={shine} strokeWidth="2"/>
      <path d="M60 8V45L100 29 80 50 60 45 35 77 40 50 60 45 48 27Z" fill={dark} opacity=".5"/>
    </g>:<>
    {[0,1].map(i=><g key={i} transform={i?'translate(120) scale(-1 1)':undefined}>
      <path d={'M'+(x+6)+' '+(y+9)+' C'+reach+' '+(y-7)+' '+reach+' 46 30 54 Q44 57 44 46'} stroke={fill} strokeWidth={4+seed%3} fill="none"/>
      <circle cx={x-8} cy={y+6} r="3.2" fill={mid}/>
    </g>)}
    <path d={profiles[k]} fill={fill} stroke={mid}/>
    <ellipse cx="60" cy={y} rx={61-x} ry="4" fill={dark} stroke={mid} strokeWidth="2"/>
    <ellipse cx="60" cy={y-1} rx={58-x} ry="2.6" fill="#341b09" opacity=".55"/>
    {seed%3===0&&<path d={'M'+x+' '+y+' Q60 '+(y-23)+' '+(120-x)+' '+y+'Z'} fill={fill}/>}
    </>}
    <circle cx="60" cy="45" r="13" stroke={shine} strokeWidth="2" fill={accent}/>
    <path d={marks[(seed>>>8)%marks.length]} fill="none" stroke={shine} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
    <rect x="50" y="73" width="20" height="5" rx="2" fill={fill}/>
    <path d="M37 87H83L91 109H29Z" fill="#122036" stroke={mid} strokeWidth="1.5"/>
    <rect x="36" y="86" width="48" height="4" rx="2" fill={fill}/>
    <rect x="26" y="108" width="68" height="5" rx="2" fill={fill}/>
    <rect x="40" y="93" width="40" height="12" rx="1" fill={mid}/>
    <text x="60" y="102" textAnchor="middle" fontSize="9" fontWeight="900" fill="#271a10">{title.slice(0,2).toUpperCase()} {String(week+1).padStart(3,'0')}</text>
  </svg>
}

export function Collection({results,go}:{results:Finish[];go:()=>void}){
  const podium=results.filter(r=>r.place<=3&&!r.cut).reverse()
  return <>
    <div className="career-ribbon">
      {[1,2,3].map(i=><div key={i}><small>{['Titles','Second place','Third place'][i-1]}</small><strong>{podium.filter(r=>r.place===i).length}</strong></div>)}
      <button onClick={go}>Find an event →</button>
    </div>
    {!podium.length?<div className="blank-prize"><h3>Your first trophy</h3><p>Finish in the top three to collect an event trophy. Win for gold, take second for silver or third for bronze.</p><button className="cta" onClick={go}>Browse tournaments</button></div>:
    <div className="prize-shelf">{podium.map(r=><article key={r.week}>
      <Trophy {...r}/><small>{['Champion','Runner-up','Third place'][r.place-1]} · {date(r.week)}</small>
      <h3>{r.title}</h3><p>{r.strokes} strokes · {r.field} players</p>
    </article>)}</div>}
  </>
}
