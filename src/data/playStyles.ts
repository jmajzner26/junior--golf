import type { Skill } from './career.ts'

// Equal starting points, different ways to score. No skill has a penalty.
export const styles=[
  {name:'Bomber',primary:'Driving distance',secondary:'Fitness',tag:'Carry the corner',play:'Take a shorter club into long par fours.'},
  {name:'Magician',primary:'Chipping',secondary:'Bunker play',tag:'Save par from trouble',play:'Get up and down from rough and greenside sand.'},
  {name:'Sniper',primary:'Driving accuracy',secondary:'Consistency',tag:'Split the fairway',play:'Find narrow landing areas and repeat your swing.'},
  {name:'Pin Hunter',primary:'Short irons',secondary:'Wedges',tag:'Attack the flag',play:'Set up shorter birdie putts with precise approaches.'},
  {name:'Closer',primary:'Putting',secondary:'Mental toughness',tag:'Own the last green',play:'Hold your nerve and make the putts that matter.'},
  {name:'Tactician',primary:'Course management',secondary:'Long irons',tag:'Play the percentages',play:'Pick safe routes and control long approaches.'}
] as const satisfies readonly {name:string;primary:Skill;secondary:Skill;tag:string;play:string}[]
export type Archetype=typeof styles[number]['name']
export const styleOf=(name:Archetype)=>styles.find(v=>v.name===name)??styles[0]
export function bonus(name:Archetype,key:Skill){
  const style=styleOf(name)
  return style.primary===key?12:style.secondary===key?6:0
}
export const specialty=(name:Archetype)=>styleOf(name).primary.toLowerCase()
