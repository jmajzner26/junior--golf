import { colors,skinTones } from '../data/career.ts'
import type { Profile } from '../career/season.ts'

export function Avatar({profile:p}:{profile:Profile}) {
  const skin=skinTones[p.skin], shirt=colors[p.shirt]
  return <svg className="portrait" viewBox="0 0 120 120" role="img" aria-label="Golfer portrait">
    <rect width="120" height="120" fill="#b3cac0"/>
    <path d="M0 100L120 28V120H0" fill="#99b7a9"/>
    <path d="M0 120Q1 94 34 89L47 82H73L87 89Q119 95 120 120" fill={shirt}/>
    <path d="M46 66V86L60 103L74 86V66" fill={skin}/>
    <path d="M46 66V82L67 95L74 86V66" fill="#091f2940"/>
    <path d="M44 81L60 103L42 94L33 98L36 88ZM76 81L60 103L78 94L87 98L84 88Z" fill="#f6f1d9"/>
    <path d="M35 47Q27 44 30 57L36 63L40 71Q61 96 80 71L84 63L90 57Q93 44 85 47V29H35" fill={skin}/>
    <path d="M36 41L41 42V54L36 51ZM84 41L79 42V54L84 51Z" fill="#422e26"/>
    <path d="M32 38Q31 8 60 8Q89 8 88 38L96 44H24Z" fill={shirt}/>
    <path d="M24 44Q60 30 96 44L84 47H36Z" fill="#092235"/>
    <text x="60" y="30" textAnchor="middle" fill={p.shirt===4?'#173240':'white'} fontWeight="900" fontStyle="italic" fontSize="14">D1</text>
    <path d="M44 54h7m18 0h7M55 70q5 3 10 0" fill="none" stroke="#372b2a" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M60 55L57 64H63" fill="#0002"/>
  </svg>
}

export function Landscape(){
  return <svg className="land" aria-hidden viewBox="0 0 1100 640" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="dawn" x2="0" y2="1"><stop stopColor="#81acb9"/><stop offset=".54" stopColor="#ffdda0"/><stop offset="1" stopColor="#f0c07b"/></linearGradient>
      <path id="spruce" d="M0 0l-3-19-20 5 10-14-7 1 10-17-6 3 10-19-5 2L0-93l11 35-5-2 10 19-6-3 10 17-7-1 10 14-20-5L2 0Z"/>
    </defs>
    <rect width="1100" height="640" fill="url(#dawn)"/>
    <circle cx="733" cy="193" r="88" fill="#fff3c4"/>
    <path fill="#fff6d8" opacity=".65" d="M386 151q75-12 133-2l35-12 87 13 105 6H386M800 86l44-5q43-22 86 0l84 6zM710 227l120-12 212 9z"/>
    <path fill="#92a5a0" d="M0 189L263 132 420 219 531 178 721 268 878 197 939 215 1100 160V440H0Z"/>
    <path fill="#698c88" d="M0 253L193 175 353 262 526 212 654 294 808 264 935 231 1100 233V440H0Z"/>
    <path fill="#43756b" d="M0 264Q335 196 700 353Q920 241 1100 264V460H0Z"/>
    {Array.from({length:100},(_,i)=>{
      const x=i*12, y=342+33*Math.sin(x/290)
      return <use key={i} href="#spruce" transform={`translate(${x} ${y}) scale(${.25+.35*Math.sin(i*72)**2})`} fill="#316456"/>
    })}
    <path fill="#699461" d="M0 351Q301 323 614 365Q924 317 1100 341V640H0Z"/>
    <path fill="#abc373" d="M0 392Q473 302 749 397L1100 348V640H0Z"/>
    <path fill="#356b48" d="M0 421Q249 355 617 403Q818 372 1100 431V640H0Z"/>
    <path fill="#86a953" d="M1100 398Q900 379 686 418Q463 463 389 420L0 510V640H1100Z"/>
    <path fill="#377778" d="M415 512Q510 436 788 487Q970 516 1100 426V640H691Z"/>
    <path fill="#afc88a" d="M674 509l288 12-155 4zm185 39l166-4-87 10zM923 493l146-12-45 11Z"/>
    <path d="M0 467Q319 391 636 468T834 570Q727 615 619 640H0Z" fill="#648f49"/>
    <path d="M289 526Q329 413 700 492T491 593Z" fill="#afd16c"/>
    <path d="M703 530Q908 493 811 556Q779 565 738 555Q714 544 680 558Q618 562 703 530" fill="#f5d994"/>
    <ellipse cx="618" cy="507" rx="13" ry="4" fill="#20493c"/>
    <path stroke="#fff3cb" strokeWidth="5" d="M618 507V285"/>
    <path fill="#c54931" d="M620 285q27 7 40 2t52 14q-21-4-43 7t-49 9"/>
    <path d="M0 542Q200 472 430 542T849 588L1100 534V640H0Z" fill="#234f3c"/>
    {[30,117,200,257,339,380,943,999,1045,1100].map((x,i)=>
      <use key={x} href="#spruce" transform={`translate(${x} ${423+i%3*20}) scale(${1.55+i%4*.56})`} fill={i%2?'#173f37':'#255343'}/>)}
    <path fill="#102e2c" d="M0 565Q258 490 570 610Q811 670 1100 531V640H0Z"/>
  </svg>
}

