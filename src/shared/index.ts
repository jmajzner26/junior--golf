/** World positions are meters. Horizontal bearings run from -Z toward +X. */
export interface Point { x: number; z: number }
export interface Vector3 extends Point { y: number }
export type SurfaceType = 'tee' | 'fairway' | 'rough' | 'green' | 'sand' | 'fringe' | 'water' | 'out'
export type LieType = SurfaceType | 'firstCut' | 'deepRough' | 'drySand' | 'wetSand' | 'pineStraw' | 'cartPath'
export interface TreeCollider extends Point {
  baseY: number
  height: number
  trunkRadius: number
  crownRadius: number
  crownBase: number // height above baseY
}
export interface Ground {
  height: number
  surface: SurfaceType
  lie?: LieType
  /** Fractions in [0,1]. Exposed grass lies can produce low-spin flyers. */
  exposure?: number
  moisture?: number
  penaltyArea?: 'red' | 'yellow'
  bunkerId?: string
  noDrop?: boolean
  /** Positive rolling deceleration in m/s², overrides the surface default. */
  resistance?: number
}
export interface Terrain {
  sample(x: number, z: number): Ground
  trees?: readonly TreeCollider[]
  treesNear?(x:number, z:number, radius:number): readonly TreeCollider[]
}
export interface Hole {
  id: string
  number: number
  par: number
  tee: Point
  pin: Point
  length: number
  terrain: Terrain
}
export interface Course { practiceRange?: boolean; id: string; name: string; holes: readonly Hole[] }
export interface Weather {
  wind: Point
  temperatureC?: number
  rain?: number
  airDensity?: number // kg/m³
  altitude?: number // meters above sea level
}
export interface GolfBall {
  position: Vector3
  velocity: Vector3
  motion: 'rest' | 'flight' | 'roll' | 'holed'
  surface: SurfaceType
  lie?: LieType
  spinRate?: number
}
export interface GolfClub {
  id: string
  /** Optional equipment design identifier. The club ID remains the gameplay slot. */
  modelCode?: string
  name: string
  /** Shaft length in meters. Estimated from kind and range if omitted. */
  length?: number
  loft?: number
  ballSpeed?: number
  spinRate?: number // rpm
  forgiveness?: number
  dispersion?: number // radians
  shotHeight?: number
  kind: 'wood' | 'iron' | 'wedge' | 'putter'
  /** Nominal full carry, or full green roll for putters. */
  range: number
  launch: number
  rollout: number
}
export interface PlayerAttributes {
  power: number
  accuracy: number
  shortGame: number
  putting: number
  composure?: number
}
export interface Golfer {
  id: string
  name: string
  attributes: PlayerAttributes
  clubs: readonly GolfClub[]
  appearance?: { heightCm: number; skin: number; shirt: number }
  handedness?: 'left' | 'right'
}
export interface ShotInput {
  clubId: string
  bearing: number
  power: number
  type?: ShotType
  /** Fractions in [-1,1]. Negative means draw, lower flight, or less spin. */
  shape?: number
  trajectory?: number
  backspin?: number
  hand?: 'left' | 'right'
  stimp?: number
  /** Full-scale flat putting distance at standard speed, in meters. */
  puttRange?: number
  /** Signed timing error in [-1,1]. Zero is square. */
  timing?: number
}
export type ShotType = 'normal' | 'punch' | 'stinger' | 'knockdown' | 'chip' | 'pitch' | 'flop' | 'explosion' | 'putt'
export type CupOutcome = 'center' | 'edgeCatch' | 'lipOut' | 'rollOver'
export interface PuttingSettings { stimp:number; autoTapIn:boolean }
export interface GreenReading extends Vector3 {
  gradient:Point
  downhill:Point
  slopePercent:number
  resistance:number
  surface:SurfaceType
}
export interface ShotEstimate {
  targetDistance:number
  requiredPower:number
  carry:number
  rollout:number
  total:number
  landing:Point
  finish:Point
  /** Estimated half axes in meters. */
  dispersion:{ lateral:number; longitudinal:number; bearing:number }
  reachable:boolean
  elevation:number
}
export type PowerBand = 'Partial' | 'Controlled' | 'Full' | 'Aggressive' | 'Maximum effort'
export type ImpactGrade = 'Perfect' | 'Excellent' | 'Good' | 'Poor' | 'Mishit'
export interface ShotDifficulty {
  manualWind?: boolean
  unevenLies?: boolean
}
export interface SwingConditions extends ShotDifficulty {
  /** Fractions from 0 to 1. Ratings on PlayerAttributes use 0 to 100. */
  fatigue: number
  pressure: number
  shotType: ShotType | 'auto' | 'full'
}
export interface Strike {
  /** Negative is early. Angles in radians, positive toward the player's screen right. */
  errorMs: number
  grade: ImpactGrade
  quality: number
  contact: 'center' | 'fat' | 'thin'
  shape: 'straight' | 'pull' | 'push' | 'hook' | 'slice' | 'draw' | 'fade'
  faceAngle: number
  launchDirection: number
  launchAngle: number
  spinAxis: number
  ballSpeed: number
  spinRate?: number
  flyer?: boolean
  rolloutFactor: number
}
export interface SwingMeter {
  stage: 'idle' | 'backswing' | 'downswing' | 'followThrough'
  /** Cursor passes zero at impact. Power and cursor use 1 for 100%. */
  cursor: number
  power: number
  band: PowerBand
  shotType: ShotType
  difficulty: number
  /** Inclusive outer bounds in milliseconds. Anything beyond poor is a mishit. */
  windowsMs: { perfect: number; excellent: number; good: number; poor: number }
  backswingMs: number
  downswingMs: number
  startedAtMs?: number
  lockedAtMs?: number
  impactAtMs?: number
  errorMs?: number
  strike?: Strike
}
export interface DropOption {
  method: 'replay' | 'lateral' | 'backOnLine' | 'outsideBunker'
  position: Point
  penalty: number
}
export interface ShotResult {
  input: ShotInput
  strike?: Strike
  start: Vector3
  /** First ground contact, before any bounce, roll or penalty relief. */
  landing?: Point
  end: GolfBall
  carry: number
  distance: number
  apex: number
  lateralMiss: number
  launchAngle: number
  ballSpeed: number
  spinRate: number
  landingAngle: number
  bounces: number
  treeHits: number
  relief?: { reason: 'out' | 'red' | 'yellow'; reference: Point; options: DropOption[] }
  duration: number
  holed: boolean
  cupOutcome?: CupOutcome
  tapIn?: boolean
  penalty: number
}
export interface Tournament {
  id: string
  name: string
  courseId: string
  rounds: number
  startDate?: string
  field?: readonly string[]
}
export interface Career {
  id: string
  golfer: Golfer
  season: number
  results: { tournamentId: string; strokes: number; place: number }[]
  scholarships?: { school: string; percent: number }[]
}
export interface GameState {
  course: Course
  hole: Hole
  golfer: Golfer
  weather: Weather
  ball: GolfBall
  phase: 'ready' | 'moving' | 'complete'
  shot: ShotInput
  estimate: ShotEstimate
  putting: PuttingSettings
  swing: SwingMeter
  conditions: SwingConditions
  strokes: number
  lastShot?: ShotResult
  drop?: DropOption
  career?: Career
  tournament?: Tournament
}
export interface GameEvents {
  backswing: SwingMeter
  downswing: SwingMeter
  impact: SwingMeter & {strike: Strike}
  followThrough: SwingMeter & {strike: Strike}
  swingCancelled: SwingMeter
  shotStarted: ShotInput
  landed: GolfBall
  shotEnded: ShotResult
  holeCompleted: {courseId: string; holeId: string; strokes: number; par: number}
  restarted: {holeId: string}
}
