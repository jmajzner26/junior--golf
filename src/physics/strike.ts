import type { GolfClub, Strike, SurfaceType, SwingMeter } from '../shared/index.ts'
import { DEG, clamp } from '../shared/units.ts'
import { impactGrade } from '../gameplay/swing.ts'

export const GRAVITY = 9.81
export const GREEN_RESISTANCE = .65
export function lieFactor(surface: SurfaceType) {
  return surface === 'sand' ? .65 : surface === 'rough' ? .9 : 1
}

export function stockSpeed(club: GolfClub, power: number, surface: SurfaceType) {
  const range = club.range * power
  return club.kind === 'putter' ? Math.sqrt(2 * GREEN_RESISTANCE * range)
    : Math.sqrt(range * lieFactor(surface) * GRAVITY / Math.sin(2 * club.launch))
}

/** Positive timing is late. Closing early pulls a right-handed shot to the left.
 * Contact loss and face rotation are continuous, independent of grade labels. */
export function resolveStrike(club: GolfClub, lie: SurfaceType, bearing: number,
  hand: 'left' | 'right', swing: SwingMeter, errorMs: number): Strike {
  const putt = club.kind === 'putter'
  const grade = impactGrade(errorMs, swing.windowsMs)
  const miss = errorMs * swing.difficulty / 125
  const magnitude = Math.abs(miss)
  const quality = 1 / (1 + .55 * miss * miss)
  const severity = 1 - quality
  const direction = (hand === 'left' ? -1 : 1) * Math.tanh(miss)
  const faceAngle = direction * (putt ? 3.7 : 7.8) * DEG * (1 - quality * .7)
  const launchDirection = bearing + faceAngle * (putt ? .95 : .78)
  const spinAxis = putt ? 0 : direction * severity * 42 * DEG
  const early = errorMs < 0
  const loss = putt ? .38 : early ? .66 : .39
  const ballSpeed = stockSpeed(club, swing.power, lie) * (1 - loss * severity)
  const launchAngle = putt ? 0 : clamp(club.launch * (1 - severity * (early ? .25 : .78)), .01, 1.5)
  const rolloutFactor = putt ? 1 : early ? 1 - .91 * severity : 1 + 1.5 * severity
  const contact = putt || magnitude <= 1 ? 'center' : early ? 'fat' : 'thin'
  const shape = magnitude <= .16 ? 'straight'
    : !putt && Math.abs(spinAxis) >= 4 * DEG ? (early ? 'hook' : 'slice')
    : early ? 'pull' : 'push'
  return { errorMs, grade, quality, contact, shape, faceAngle, launchDirection,
    launchAngle, spinAxis, ballSpeed, rolloutFactor }
}
