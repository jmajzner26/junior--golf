// Signed bunker yards select a bank (left is negative). The bend is in metres
// at the turning point, elevation is tee to green, and width is the landing zone.
export type Theme='hudson'|'atlantic'|'palm'|'ridge'
export type Hazard='left'|'right'|'cross'|'island'|'inlet'|'dry'
export type Plan=[name:string,par:3|4|5,yards:number,bend:number,turn:number,
  rise:number,width:number,water:Hazard,green:number,...bunkers:number[]]
export interface Routing{
  id:Theme;name:string;setting:string;rating:number;slope:number
  wind:[number,number];holes:Plan[]
}
export const routings:Routing[]=[
{id:'hudson',name:'Hudson Valley Country Club',setting:'Parkland · Maple corridors',rating:72.6,slope:134,wind:[1.7,-.8],holes:[
 ['Orchard Gate',4,393,14,218,6,30,'left',1,-220,265],
 ['Mill Race',5,504,-22,278,-7,32,'cross',3,244,-299,398],
 ['Stone Wall',3,173,0,90,4,23,'right',2,-114],
 ['Fox Hollow',4,438,-18,256,-11,27,'right',4,236,-282],
 ['Shortcut',4,294,22,181,-4,26,'left',0,195,-245],
 ['West Meadow',5,562,17,305,9,34,'right',2,-263,305,-422],
 ['Schoolhouse',4,374,-12,204,2,29,'dry',5,221,-252],
 ['Old Quarry',3,202,0,95,-12,26,'cross',0,145],
 ['Veranda',4,449,21,265,8,26,'inlet',1,-239,279],
 ['Cider Press',4,408,-17,235,-4,28,'left',3,220,263],
 ['Heron Pond',3,154,0,90,-3,22,'inlet',4,-107],
 ['Split Oak',5,527,-24,320,7,29,'right',1,252,-279,420],
 ['Hillside',4,427,13,269,12,26,'dry',5,-261,291],
 ['Stone Arch',4,363,19,213,-8,28,'cross',0,-229,248],
 ['Red Maple',3,188,0,109,3,27,'left',2,132],
 ['The Sickle',4,417,-24,251,6,25,'right',4,240,-283],
 ['Old Ferry',5,493,15,278,-10,32,'inlet',3,-222,276,-379],
 ['The Manor',4,455,-14,265,11,29,'left',5,-242,265,-310]
]},
{id:'atlantic',name:'Atlantic Dunes Golf Club',setting:'Coastal links · Sea wind',rating:73.1,slope:137,wind:[6.6,3.1],holes:[
 ['Salt Spray',4,392,-13,232,-5,37,'dry',0,199,-248,283],
 ['Windward',4,449,21,262,4,34,'right',2,-219,270],
 ['Bell Buoy',3,166,0,82,-3,24,'cross',1,119],
 ['Whale Back',5,519,23,302,7,38,'dry',4,-234,268,-403],
 ['Shipwreck',4,283,-19,160,-6,30,'right',5,177,-231],
 ['Tide Line',3,213,0,110,2,31,'left',3,-136,158],
 ['Herringbone',4,413,-16,264,8,33,'dry',0,211,-256,292],
 ['Gull Colony',5,571,-26,284,-7,40,'inlet',2,238,-284,390,-463],
 ['Lighthouse',4,387,16,202,5,32,'cross',4,-217,258],
 ['The Narrows',4,348,18,180,-2,26,'left',1,-184,221],
 ['Brass Bell',3,141,0,76,4,25,'inlet',3,90],
 ['Smuggler',5,487,-20,279,-8,34,'right',5,207,-274,384],
 ['Broken Mast',4,465,20,235,2,39,'dry',2,-229,265,-317],
 ['Tern Point',4,399,-22,221,5,35,'left',4,247,-297],
 ['Low Water',3,193,0,101,-5,24,'cross',0,-137],
 ['Blowout',4,431,12,257,7,31,'dry',1,203,-243,277],
 ['Soundings',3,176,0,93,-7,23,'right',5,120],
 ['Home Port',5,544,-17,327,4,35,'cross',3,-239,276,-421,478]
]},
{id:'palm',name:'Palm Shores Golf Club',setting:'Florida · Lakes and islands',rating:71.8,slope:131,wind:[-2.9,-1.1],holes:[
 ['Royal Palms',4,381,17,230,2,35,'left',3,-217,264],
 ['Blue Lagoon',3,157,0,88,-1,28,'island',0],
 ['Egret Bend',5,512,-25,305,1,37,'right',2,246,-286,387],
 ['Cypress',4,426,-15,241,-2,30,'inlet',5,-237,277],
 ['Coral Cut',4,308,19,194,-1,28,'left',1,-171,221],
 ['Sand Dollar',3,185,0,96,2,26,'cross',4,119],
 ['Mangrove',4,416,23,238,1,33,'left',0,-237,287],
 ['Pelican Bay',5,548,-19,315,-2,34,'cross',5,251,-295,414],
 ['The Cabana',4,405,13,259,2,31,'island',2,-220,261],
 ['Banyan',4,354,-17,193,-1,32,'right',4,197,-231],
 ['Silver Lake',5,492,22,269,1,36,'inlet',1,-251,280,-382],
 ['Pink Shell',3,134,0,70,0,24,'island',3],
 ['Osprey',4,438,19,277,-2,34,'left',5,-222,272,-318],
 ['Sun Deck',4,389,-12,245,2,30,'cross',2,217,-250],
 ['The Key',3,207,0,120,-1,28,'inlet',0,-141],
 ['Sawgrass',5,567,-23,292,1,38,'right',4,217,-266,411,-469],
 ['Causeway',4,326,15,175,0,29,'island',1,-184,224],
 ['Sunset Pier',4,447,-20,255,2,34,'right',3,244,-282]
]},
{id:'ridge',name:'Mountain Ridge Golf Club',setting:'High country · Alpine forest',rating:74.2,slope:143,wind:[-3.8,1.2],holes:[
 ['Timberline',4,436,18,242,-26,33,'dry',2,-229,274],
 ['Granite Shelf',3,196,0,97,-23,27,'cross',4,135],
 ['Switchback',5,538,-26,295,24,36,'dry',1,236,-288,412],
 ['Eagle Pass',4,474,-18,263,-34,32,'left',0,221,-294],
 ['Fir Hollow',4,385,21,225,15,28,'dry',5,-209,255],
 ['Snowmelt',3,167,0,76,9,25,'inlet',3,-110],
 ['The Chute',5,515,16,274,-31,34,'cross',0,-232,285,-408],
 ['Summit',4,402,-22,223,26,30,'dry',4,222,-261],
 ['Base Camp',4,357,17,205,-18,29,'right',1,-214,252],
 ['Gondola',5,587,25,324,-38,38,'dry',3,-248,301,-413,479],
 ['Alpine Lake',3,223,0,115,-29,29,'inlet',5,157],
 ['The Saddle',4,421,-19,254,19,30,'dry',2,238,-283],
 ['Bear Den',4,316,-21,175,-27,27,'right',4,183,-241],
 ['Ravine',4,453,23,268,-16,33,'cross',0,-244,283],
 ['Needle Rock',3,148,0,75,12,24,'dry',1,-92],
 ['Rockslide',5,561,-24,338,28,37,'left',5,221,-272,396],
 ['High Traverse',4,394,14,238,-22,28,'dry',3,214,-259],
 ['The Lodge',4,469,-17,272,-32,31,'inlet',2,254,-299]
]}
]
