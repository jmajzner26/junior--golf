import { useLayoutEffect, useRef } from 'react'
import type { GameState, SurfaceType } from '../shared/index.ts'
import { YARD, distance } from '../shared/units.ts'
import { TourTerrain } from '../gameplay/courseTerrain.ts'
import { landscapes } from '../gameplay/venues.ts'

const colors: Record<SurfaceType, string> = {
  tee:'#90c880', rough:'#265c46', green:'#b1dc85', fringe:'#78a960',
  fairway:'#71aa62', water:'#459db8', sand:'#ffe2ae', out:'#102c32'
}

const width = 128, height = 274

export function HoleMap({ hole, ball, estimate, phase }: GameState) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const p = ball.position
  const target = phase === 'ready'
    ? estimate.carry ? estimate.landing : estimate.finish
    : p
  const { tee, pin } = hole
  const cx = (tee.x + pin.x) / 2, cz = (tee.z + pin.z) / 2
  // Quantize extra coverage so the terrain isn't resampled every frame.
  const points = [tee, pin, p, target]
  const span = Math.max(...points.flatMap(q => [
    Math.abs(q.x - cx) / (width / 2 - 12), Math.abs(q.z - cz) / (height / 2 - 24)
  ]))
  const scale = 10 / Math.max(4, Math.ceil(span * 10))
  const x = (v: number) => width / 2 + (v - cx) * scale
  const y = (v: number) => height / 2 + (v - cz) * scale
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(width * 2, height * 2)
    const shades={...colors}
    if(hole.terrain instanceof TourTerrain){
      const [fairway,rough,green]=landscapes[hole.terrain.design.club.region]
      Object.assign(shades,{fairway,rough,green})
    }
    const palette = Object.fromEntries(Object.entries(shades).map(([key, hex]) =>
      [key, parseInt(hex.slice(1), 16)]))
    for (let j = 0; j < image.height; j++) {
      const wz = cz + (j - height) / (2 * scale)
      for (let i = 0; i < image.width; i++) {
        const wx = cx + (i - width) / (2 * scale)
        const { surface } = hole.terrain.sample(wx, wz)
        const rgb = palette[surface] ?? palette.rough
        const stripe = surface === 'fairway' && Math.floor((wz + .4 * wx) / 10) % 2 ? 10 : 0
        const k = 4 * (j * image.width + i)
        image.data[k] = (rgb >> 16) + stripe
        image.data[k + 1] = ((rgb >> 8) & 255) + stripe
        image.data[k + 2] = (rgb & 255) + stripe
        image.data[k + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }, [hole, scale, cx, cz])

  return <aside className="hole-map plate" aria-label="Hole overview">
    <canvas width={width*2} height={height*2} ref={canvas}/>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Ball, flag and stock target">
      {[100, 200, 300, 400, 500].filter(yd => yd * YARD < distance(tee,pin)-24 && tee.z > pin.z)
        .map(yd => <g key={yd} transform={`translate(0 ${y(pin.z + yd * YARD)})`}>
          <path stroke="#ffffff85" d="M0 0h5"/><text x="8" y="3" fill="white" fontSize="9">{yd}</text>
        </g>)}
      <g transform={`translate(${x(pin.x)} ${y(pin.z)})`}>
        <ellipse rx="4" ry="2" fill="#082436"/>
        <path stroke="white" strokeWidth="2" d="M0 0v-19"/>
        <path d="M1-19l14 4-14 5" fill="#ff5947"/>
      </g>
      {phase === 'ready' && <>
        <line x1={x(p.x)} y1={y(p.z)} x2={x(target.x)} y2={y(target.z)} stroke="white" strokeWidth="1.5" strokeDasharray="4 3"/>
        <g transform={`translate(${x(target.x)} ${y(target.z)})`} stroke="#ffdc7b" strokeWidth="2" fill="none">
          <circle r="7"/><path d="M-10 0h6m8 0h6M0-10v6m0 8v6"/>
        </g>
      </>}
      <circle cx={x(p.x)} cy={y(p.z)} r="5" fill="white" stroke="#082436" strokeWidth="2"/>
    </svg>
  </aside>
}
