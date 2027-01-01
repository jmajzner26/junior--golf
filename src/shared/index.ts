/** World positions are meters. Horizontal bearings run from -Z toward +X. */
export interface Point { x: number; z: number }
export interface Vector3 extends Point { y: number }
export type SurfaceType = 'tee' | 'fairway' | 'rough' | 'green' | 'sand' | 'fringe' | 'water' | 'out'
export interface Ground {
  height: number
  surface: SurfaceType
  /** Positive rolling deceleration in m/s², overrides the surface default. */
  resistance?: number
}
export interface Terrain { sample(x: number, z: number): Ground }
export interface Hole {
  id: string
  number: number
  par: number
  tee: Point
  pin: Point
  length: number
  terrain: Terrain
}
export interface Course { id: string; name: string; holes: readonly Hole[] }
export interface Weather { wind: Point; temperatureC?: number; rain?: number }
export interface GolfBall {
  position: Vector3
  velocity: Vector3
  motion: 'rest' | 'flight' | 'roll' | 'holed'
  surface: SurfaceType
}
export interface GolfClub {
  id: string
  name: string
  /** Shaft length in meters. Estimated from kind and range if omitted. */
  length?: number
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
  handedness?: 'left' | 'right'
}
export interface ShotInput {
  clubId: string
  bearing: number
  power: number
  /** Signed timing error in [-1,1]. Zero is square. */
  timing?: number
}
export type ShotType = 'full' | 'pitch' | 'chip' | 'putt'
export type PowerBand = 'Partial' | 'Controlled' | 'Full' | 'Aggressive' | 'Maximum effort'
export type ImpactGrade = 'Perfect' | 'Excellent' | 'Good' | 'Poor' | 'Mishit'
export interface SwingConditions {
  /** Fractions from 0 to 1. Ratings on PlayerAttributes use 0 to 100. */
  fatigue: number
  pressure: number
  shotType: ShotType | 'auto'
}
export interface Strike {
  /** Negative is early. Angles in radians, positive toward the player's screen right. */
  errorMs: number
  grade: ImpactGrade
  quality: number
  contact: 'center' | 'fat' | 'thin'
  shape: 'straight' | 'pull' | 'push' | 'hook' | 'slice'
  faceAngle: number
  launchDirection: number
  launchAngle: number
  spinAxis: number
  ballSpeed: number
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
export interface ShotResult {
  input: ShotInput
  strike?: Strike
  start: Vector3
  end: GolfBall
  carry: number
  distance: number
  duration: number
  holed: boolean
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
  swing: SwingMeter
  conditions: SwingConditions
  strokes: number
  lastShot?: ShotResult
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
