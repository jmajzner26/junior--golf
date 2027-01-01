import type { Point } from './index.ts'

export const YARD = 0.9144
export const FOOT = YARD / 3
export const DEG = Math.PI / 180
export const distance = (a: Point, b: Point) => Math.hypot(b.x-a.x, b.z-a.z)
export const bearing = (a: Point, b: Point) => Math.atan2(b.x-a.x, a.z-b.z)
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low,n))

export function display(m: number, feet = m < 12 * YARD) {
  return feet ? (m/FOOT).toFixed(m < 3 ? 1 : 0) + ' ft' : Math.round(m/YARD) + ' yd'
}
