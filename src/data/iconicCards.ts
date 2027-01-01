import type { Club } from '../gameplay/venues.ts'

export const rankingUrl='https://golf.com/travel/courses/top-100-courses-world-2025-26/'

// Published scorecard facts for a specific tee set. Tara Iti and Royal
// Melbourne use metre cards converted to the nearest yard per hole.
// Bends (positive = dogleg right) and rises are authored estimates in
// metres from routing guides. These are not georeferenced survey data.
export interface IconicCard extends Omit<Club,'id'> {
  landscape:string; notes:string; width:number; canopy:number
  tee:string; pars:string; yards:number[]; bends:number[]; rises:number[]
  scorecard:string; guide:string
}

export const iconicCards:IconicCard[]=[
  {
    name:"Pine Valley",city:"New Jersey, USA",region:'boreal',grass:['#568c48','#3a5331','#94b862'],
    landscape:"Pine barrens",notes:"Pine corridors break into broad sandy carries.",width:19,canopy:1.02,
    tee:"Back",pars:'443434544344435444',yards:[421,368,198,451,238,394,636,326,458,161,397,337,486,220,615,475,345,483],
    bends:[15,-13,0,31,0,52,-8,6,16,0,18,-12,-23,0,16,21,8,19],
    rises:[3,11,-7,4,10,2,3,4,-3,-5,5,2,4,-8,8,2,6,4],
    scorecard:'https://www.golfify.io/courses/pine-valley-golf-club-pine-valley',guide:'https://www.top100golfcourses.com/golf-course/pine-valley/reviews/35049'
  },
  {
    name:"Cypress Point",city:"California, USA",region:'links',grass:['#6b9248','#586639','#9cba6a'],
    landscape:"Monterey Peninsula",notes:"Del Monte Forest gives way to dunes and Pacific inlets.",width:17,canopy:0.9,
    tee:"Mens",pars:'453455344544443344',yards:[421,548,162,384,493,518,168,363,292,480,437,404,365,388,143,231,393,346],
    bends:[10,32,0,-17,14,-26,0,18,-9,21,-20,11,22,-18,0,0,-25,32],
    rises:[-4,5,-3,6,-3,7,-5,3,2,-6,6,2,-4,-7,-3,-5,3,9],
    scorecard:'https://www.golfify.io/courses/cypress-point-club',guide:'https://www.carlsongolfdesign.com/studycpc'
  },
  {
    name:"St Andrews · Old Course",city:"Fife, Scotland",region:'links',grass:['#8f9f55','#9c8b50','#abbc74'],
    landscape:"Open links",notes:"Wide shared landing areas, deep pots and the Swilcan Burn.",width:29,canopy:0,
    tee:"Blue",pars:'444454434434454444',yards:[376,411,370,419,514,374,359,166,347,340,174,316,418,530,414,381,455,357],
    bends:[0,7,-6,14,-8,11,-8,0,1,-4,0,9,-7,18,8,11,29,0],
    rises:[0,2,1,2,1,0,-2,1,2,-2,2,3,0,3,-2,1,2,3],
    scorecard:'https://www.golfify.io/courses/st-andrews-golf-links-old',guide:'https://www.coral.co.uk/en/news/st-andrews-course-guide/'
  },
  {
    name:"Royal County Down",city:"Newcastle, Northern Ireland",region:'links',grass:['#82994c','#918141','#a6bb69'],
    landscape:"Dune links",notes:"Narrow corridors between high dunes and gorse banks.",width:16,canopy:0,
    tee:"Championship",pars:'544344344345434445',yards:[539,444,475,229,440,396,144,429,483,196,442,525,446,212,468,337,433,548],
    bends:[-13,22,-12,0,-18,9,0,13,-24,0,14,-18,12,0,-14,8,-8,23],
    rises:[2,4,3,-3,5,-2,-4,4,-11,-3,2,4,-2,-4,3,2,-3,1],
    scorecard:'https://www.golfify.io/courses/royal-county-down-golf-club-championship-links',guide:'https://www.golfmonthly.com/courses/top-100-courses/royal-county-down-golf-club-championship-course-review-60415'
  },
  {
    name:"Shinnecock Hills",city:"New York, USA",region:'meadow',grass:['#6d994f','#888c4d','#a0bc6e'],
    landscape:"Long Island",notes:"Open ridgelines, fescue rough and the angled green of the Redan seventh.",width:18,canopy:0,
    tee:"Red",pars:'434454344434444534',yards:[391,221,470,409,535,456,189,394,432,415,159,469,374,463,409,540,180,426],
    bends:[13,0,5,-23,-12,27,0,9,20,-10,0,-6,10,-11,16,-21,0,13],
    rises:[5,3,-4,5,-3,2,4,1,9,-9,6,-6,3,4,-5,3,2,8],
    scorecard:'https://www.golfify.io/courses/shinnecock-hills-golf-course',guide:'https://www.golfshake.com/news/view/12617/Hole_by_Hole_Guide_to_Shinnecock_Hills.html'
  },
  {
    name:"National Golf Links of America",city:"New York, USA",region:'links',grass:['#8aa053','#97874d','#adc476'],
    landscape:"Peconic Bay",notes:"Broad fairways lead to bold, sculpted green complexes.",width:24,canopy:0.05,
    tee:"Red",pars:'444343545444344445',yards:[330,330,426,195,478,141,478,400,540,450,432,459,174,393,417,415,375,502],
    bends:[-8,10,14,0,21,0,-26,12,-34,11,-17,20,0,-12,-5,25,15,-24],
    rises:[6,-1,1,2,4,-2,-3,4,3,-4,3,1,-3,3,-1,2,-4,4],
    scorecard:'https://www.golfify.io/courses/national-golf-links-of-america',guide:'https://golfcoursegurus.com/reviews/national-golf-links-of-america/'
  },
  {
    name:"Royal Melbourne · West",city:"Victoria, Australia",region:'park',grass:['#8ca255','#8c824a','#a1b568'],
    landscape:"Melbourne Sandbelt",notes:"Firm turf and sharp sand faces framed by low woodland.",width:21,canopy:0.48,
    tee:"Blue",pars:'454534344445345344',yards:[429,491,354,504,176,428,148,378,416,312,455,476,147,366,475,221,439,433],
    bends:[16,-32,17,-26,0,45,0,-16,21,12,-25,-10,0,-16,13,0,-31,10],
    rises:[3,-3,5,-1,4,5,-5,3,2,-4,4,-4,1,4,-3,-5,5,2],
    scorecard:'https://www.royalmelbourne.com.au/courses/the-west-course/',guide:'https://www.royalmelbourne.com.au/courses/the-west-course/'
  },
  {
    name:"Augusta National",city:"Georgia, USA",region:'boreal',grass:['#549b46','#396934','#94c45d'],
    landscape:"Georgia pines",notes:"Rolling avenues of pines descend to Rae’s Creek.",width:20,canopy:0.93,
    tee:"Masters 2026",pars:'454343454443545344',yards:[445,585,350,240,495,180,450,570,460,495,520,155,545,440,550,170,440,465],
    bends:[17,-41,-6,0,-19,0,5,-22,-29,-36,17,0,-48,6,-9,0,4,28],
    rises:[10,-17,4,-7,11,-9,7,14,7,-25,-17,-3,4,9,-6,-1,7,16],
    scorecard:'https://www.golfchannel.com/news/masters-augusta-national-hole-by-hole-description-rankings',guide:'https://www.masters.com/pdf/2026%20Masters%20Course%20Map.pdf'
  },
  {
    name:"Oakmont",city:"Pennsylvania, USA",region:'meadow',grass:['#63914a','#476330','#9bb665'],
    landscape:"Pennsylvania hills",notes:"Open slopes and long belts of sand flank the driving lanes.",width:16,canopy:0.01,
    tee:"Black",pars:'444543435445344344',yards:[482,340,428,609,382,194,479,288,477,462,379,667,183,358,499,231,313,484],
    bends:[-4,7,6,-17,10,0,-6,0,12,-12,4,-19,0,6,-8,0,10,4],
    rises:[-9,3,8,-7,2,-3,6,2,8,-8,7,-8,2,3,-4,1,-2,9],
    scorecard:'https://www.golfify.io/courses/oakmont-country-club-oakmont',guide:'https://www.nbcsports.com/golf/news/u-s-open-2025-hole-by-hole-look-at-oakmont-country-club'
  },
  {
    name:"Sand Hills",city:"Nebraska, USA",region:'meadow',grass:['#8e9f51','#9f894d','#abb96b'],
    landscape:"Prairie dunes",notes:"Windblown sand and open ridges frame generous landing areas.",width:25,canopy:0,
    tee:"Back",pars:'543443444444354534',yards:[549,458,216,485,412,198,283,367,402,472,408,417,216,508,469,612,150,467],
    bends:[12,-10,0,8,-24,0,9,13,-16,18,-28,19,0,21,-12,26,0,-17],
    rises:[5,-6,-2,7,4,-8,6,-4,2,8,-11,3,4,-4,9,-3,-6,7],
    scorecard:'https://www.golfify.io/courses/sand-hills-golf-club',guide:'https://golfclubatlas.com/course-profile/sand-hills/'
  },
  {
    name:"Muirfield",city:"Gullane, Scotland",region:'links',grass:['#82994e','#9c874c','#a7bb6f'],
    landscape:"East Lothian",notes:"Two loops of linksland lined with deep pot bunkers.",width:18,canopy:0.04,
    tee:"Black",pars:'444354345444344354',yards:[448,365,377,227,559,467,185,443,556,470,387,380,191,476,445,186,576,471],
    bends:[-7,14,-17,0,22,-14,0,24,-27,13,-21,4,0,17,-19,0,-28,8],
    rises:[1,-2,3,1,2,-4,-1,4,1,2,-2,4,2,1,-3,1,4,0],
    scorecard:'https://www.golfify.io/courses/muirfield-golf-club-gullane',guide:'https://www.posterage.com/golf/muirfield'
  },
  {
    name:"Royal Dornoch",city:"Highlands, Scotland",region:'links',grass:['#809b52','#9c8647','#a5bd69'],
    landscape:"Dornoch Firth",notes:"Raised greens and sandy slopes above the firth.",width:18,canopy:0,
    tee:"Blue",pars:'434443445345344444',yards:[331,184,413,422,353,161,479,434,529,174,449,535,180,445,360,401,405,456],
    bends:[-4,0,16,-15,11,0,-12,7,16,0,-11,13,0,25,-7,17,-13,11],
    rises:[1,4,3,6,-3,5,2,-9,1,-2,3,-1,5,2,3,4,-4,6],
    scorecard:'https://www.golfify.io/courses/royal-dornoch-golf-club-championship',guide:'https://royaldornoch.com/championship-course-2/'
  },
  {
    name:"Merion · East",city:"Pennsylvania, USA",region:'park',grass:['#619647','#3d5d30','#98ba64'],
    landscape:"Ardmore",notes:"A winding creek and a quarry punctuate narrow fairways.",width:15,canopy:0.55,
    tee:"Back",pars:'453544443444344434',yards:[350,536,219,600,418,420,362,359,196,303,367,380,115,418,411,430,245,463],
    bends:[19,-23,0,-13,-16,8,7,-10,0,12,-23,21,0,9,20,-12,0,15],
    rises:[-6,2,6,-7,-5,8,2,4,-9,2,-5,4,2,7,5,-5,-8,6],
    scorecard:'https://www.golfify.io/courses/merion-golf-club-east',guide:'https://www.iputtaround.com/blog/merion2022'
  },
  {
    name:"Royal Portrush · Dunluce",city:"Portrush, Northern Ireland",region:'links',grass:['#799549','#908244','#9fb664'],
    landscape:"Antrim coast",notes:"Narrow ridges and deep hollows above the Atlantic.",width:17,canopy:0,
    tee:"The Open 2025",pars:'453443544445344344',yards:[420,575,176,502,372,193,607,434,432,450,475,532,199,466,429,236,409,474],
    bends:[11,-16,0,6,28,0,21,-10,13,24,-12,-22,0,18,9,0,-20,11],
    rises:[4,-3,-5,4,-10,-4,6,3,-2,5,4,-3,-2,6,-4,7,-10,4],
    scorecard:'https://www.theopen.com/previous-opens/royal-portrush-153rd-open/course-guide',guide:'https://www.theopen.com/previous-opens/royal-portrush-153rd-open/course-guide'
  },
  {
    name:"Pebble Beach Golf Links",city:"California, USA",region:'links',grass:['#63964a','#4b6234','#9cbd6b'],
    landscape:"Carmel Bay",notes:"Clifftop approaches and small greens along the Pacific.",width:17,canopy:0.34,
    tee:"Blue",pars:'454435344443454435',yards:[377,511,390,326,192,506,106,427,481,446,373,201,403,572,396,401,177,543],
    bends:[26,-9,-41,14,0,18,0,34,9,12,-6,0,9,-26,-13,28,0,-38],
    rises:[-4,1,-7,-5,-4,13,-10,-5,-6,-3,8,5,6,9,2,-7,-3,2],
    scorecard:'https://offcourse.co/courses/scorecard/pebble-beach-golf-links/',guide:'https://www.pebblebeach.com/golf/pebble-beach-golf-links/'
  },
  {
    name:"Fishers Island Club",city:"New York, USA",region:'links',grass:['#7c9c50','#928a51','#a1bc6f'],
    landscape:"Long Island Sound",notes:"Small coves and rocky shorelines divide a rolling island course.",width:20,canopy:0.035,
    tee:"Blue",pars:'434435454434445345',yards:[396,172,335,397,229,520,363,465,364,401,164,389,400,425,533,146,415,452],
    bends:[6,0,-14,9,0,28,-17,16,-5,19,0,-14,10,-9,20,0,26,-18],
    rises:[-4,-5,4,3,-4,7,-2,6,-5,4,-6,3,-5,5,3,-4,3,5],
    scorecard:'https://www.golfify.io/courses/fishers-island-club',guide:'https://www.thefriedegg.com/courses/fishers-island-club'
  },
  {
    name:"Chicago Golf Club",city:"Illinois, USA",region:'meadow',grass:['#629447','#566c38','#99ba6b'],
    landscape:"Wheaton",notes:"Open grassland with squared greens and geometric bunkers.",width:23,canopy:0.03,
    tee:"White",pars:'443544344344344544',yards:[450,440,219,536,320,395,207,413,406,139,410,414,149,351,393,525,382,425],
    bends:[10,-6,0,-17,9,15,0,-12,5,0,-24,11,0,-5,17,-12,8,12],
    rises:[2,-3,1,2,4,-4,0,3,2,-1,4,-3,2,1,5,-2,2,3],
    scorecard:'https://www.golfify.io/courses/chicago-golf-club',guide:'https://www.chicagogolfreport.com/chicago-golf-club/'
  },
  {
    name:"Turnberry · Ailsa",city:"Ayrshire, Scotland",region:'links',grass:['#8d9f56','#99874c','#acc074'],
    landscape:"Firth of Clyde",notes:"Coastal carries give way to inland dunes and Wilson’s Burn.",width:18,canopy:0,
    tee:"Black",pars:'444353543534453444',yards:[441,425,496,194,531,171,575,476,248,565,215,468,409,568,234,479,509,485],
    bends:[9,-15,11,0,16,0,-21,22,0,-19,0,16,-17,26,0,8,-18,15],
    rises:[2,2,-3,-4,1,3,-6,6,-3,3,-3,5,8,-5,-2,-3,4,2],
    scorecard:'https://www.golfify.io/courses/turnberry-golf-club-ailsa',guide:'https://www.turnberry.co.uk/ailsa-golf-course-scotland'
  },
  {
    name:"Tara Iti",city:"Northland, New Zealand",region:'links',grass:['#99a758','#a18e54','#afc477'],
    landscape:"Te Arai",notes:"Fairways blend into sprawling sand on the Pacific dunes.",width:27,canopy:0.055,
    tee:"Championship",pars:'434454444354443435',yards:[392,173,446,340,562,462,292,432,472,230,534,480,317,457,180,377,160,547],
    bends:[-22,0,6,20,-6,5,-19,22,23,0,21,-4,8,-6,0,5,0,-8],
    rises:[5,-3,4,-4,6,-3,5,-4,4,-2,6,2,3,-4,-5,4,2,4],
    scorecard:'https://www.golfify.io/courses/tara-iti-golf-club',guide:'https://caddiestroke.com/en/golf-courses/new-zealand/tara-iti/'
  },
  {
    name:"Pinehurst No. 2",city:"North Carolina, USA",region:'boreal',grass:['#789a4b','#94824e','#a1b96a'],
    landscape:"Carolina Sandhills",notes:"Pine-lined sandscapes surround crowned greens and runoffs.",width:18,canopy:0.69,
    tee:"U.S. Open",pars:'444453443544443434',yards:[402,507,387,529,576,242,424,502,191,617,483,484,385,473,202,528,205,451],
    bends:[13,-12,9,-19,-22,0,29,13,0,12,-8,18,-9,-13,0,-20,0,11],
    rises:[3,1,4,-6,5,-2,2,6,-3,4,3,-3,4,2,-3,1,3,2],
    scorecard:'https://www.golfify.io/courses/pinehurst-resort-country-club-2',guide:'https://www.pinehurst.com/news/the-pinehurst-no-2-restoration-a-hole-by-hole-tour/'
  }
]
