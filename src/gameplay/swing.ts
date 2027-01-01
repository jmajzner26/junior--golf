import type {
  GolfBall, GolfClub, Golfer, ImpactGrade, PowerBand, ShotInput,
  ShotType, SwingConditions, SwingMeter, Weather
} from '../shared/index.ts'
import { clamp } from '../shared/units.ts'

export const BACKSWING_MS = 1250
export const MAX_POWER = 1.10
export const MIN_PRESS_MS = 60

export interface SwingSetup {
  golfer: Golfer
  ball: GolfBall
  weather: Weather
  conditions: SwingConditions
  shot: ShotInput
}

export function powerBand(power: number): PowerBand {
  if (power < .50) return 'Partial'
  if (power < .90) return 'Controlled'
  if (power <= 1) return 'Full'
  if (power < 1.05) return 'Aggressive'
  return 'Maximum effort'
}

export function impactGrade(errorMs: number, windows: SwingMeter['windowsMs']): ImpactGrade {
  const miss = Math.abs(errorMs)
  if (miss <= windows.perfect) return 'Perfect'
  if (miss <= windows.excellent) return 'Excellent'
  if (miss <= windows.good) return 'Good'
  if (miss <= windows.poor) return 'Poor'
  return 'Mishit'
}

function shotType(club: GolfClub, setup: SwingSetup): ShotType {
  if (club.kind === 'putter') return 'putt'
  const type = setup.conditions.shotType
  return type==='auto' ? setup.shot.type ?? 'normal' : type==='full'?'normal':type
}

function shaft(club: GolfClub) {
  if (club.length !== undefined) return club.length
  if (club.kind === 'wood') return clamp(.98 + .16 * club.range / 230, 1.02, 1.14)
  if (club.kind === 'iron') return clamp(.82 + club.range * .001, .9, 1.03)
  return club.kind === 'wedge' ? .895 : .86
}

// Baseline: a 75-rated golfer, stock driver, calm tee, 100% power.
function difficulty(setup: SwingSetup, club: GolfClub, type: ShotType, power: number) {
  const { conditions, weather, ball, golfer } = setup
  const a = golfer.attributes
  const skill = type === 'putt' ? a.putting :
    ['normal','punch','stinger','knockdown'].includes(type) ? a.accuracy : a.shortGame
  const control = (75 - skill) * .004 + (75 - a.power) * .002 * power
  const pressure = conditions.pressure * (.45 - .003 * (a.composure ?? 75))
  const length = (shaft(club) - 45.5*.0254) * .50
  const lie = ball.lie === 'deepRough' ? .32 : ball.lie === 'firstCut' ? .06
    : ball.surface === 'sand' ? .26 : ball.surface === 'rough' ? .14
    : ball.surface === 'fringe' ? .04 : 0
  const technique = {normal:0,punch:.04,stinger:.21,knockdown:.06,chip:-.04,pitch:.04,
    flop:.27,explosion:.14,putt:-.08}[type]
  const effort = .12 * (power - 1) + 3.5 * Math.max(0, power - 1)
  const climate = .012 * Math.hypot(weather.wind.x, weather.wind.z)
    + .18 * clamp(weather.rain ?? 0, 0, 1)
    + .005 * Math.max(0, Math.abs((weather.temperatureC ?? 20) - 20) - 8)
  return clamp(1 + control + pressure + length + lie + technique + effort
    + conditions.fatigue * .30 + climate + Math.abs(setup.shot.shape??0)*.12, .55, 2.5)
}

export function meter(setup: SwingSetup, power = setup.shot.power): SwingMeter {
  const club = setup.golfer.clubs.find(c => c.id === setup.shot.clubId)!
  const type = shotType(club, setup)
  const d = difficulty(setup, club, type, power)
  return {
    stage: 'idle', cursor: 0, power, band: powerBand(power), shotType: type,
    difficulty: d, backswingMs: type==='putt'?1500:BACKSWING_MS,
    downswingMs: type==='putt'?550+220*power:380 + 400 * power,
    windowsMs: { perfect: 20/d, excellent: 45/d, good: 80/d, poor: 125/d }
  }
}

// Input samples the same clock as rendering, even when no frame has been drawn.
export function sampleSwing(setup: SwingSetup, swing: SwingMeter, now: number): SwingMeter {
  if (swing.stage === 'backswing') {
    const elapsed = now - swing.startedAtMs!
    const power = clamp(elapsed * MAX_POWER / swing.backswingMs, 0, MAX_POWER)
    return { ...meter(setup, power), stage: 'backswing', startedAtMs: swing.startedAtMs, cursor: power }
  }
  if (swing.stage === 'downswing') {
    const errorMs = now - swing.impactAtMs!
    return { ...swing, errorMs, cursor: clamp(-errorMs * swing.power / swing.downswingMs, -.25, swing.power) }
  }
  return swing
}
