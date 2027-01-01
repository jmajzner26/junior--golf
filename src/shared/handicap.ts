// Career math stores strokes relative to scratch. In golf notation a player
// better than scratch gives strokes back and displays a plus sign.
export function formatHandicap(strokes:number):string {
  const tenths=Math.round(Math.abs(strokes)*10)
  return (strokes<0 && tenths>0 ? '+' : '')+(tenths/10).toFixed(1)
}
