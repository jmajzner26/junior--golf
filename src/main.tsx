import { createRoot } from 'react-dom/client'
import { createGame } from './engine/game.ts'
import { course } from './world/course.ts'
import { mountView } from './graphics/view.ts'
import { golfer } from './engine/demo/fixture.ts'
import { Hud } from './ui/Hud.tsx'

const game = createGame(course,golfer)
createRoot(document.getElementById('root')!).render(<Hud game={game} mountView={mountView}/>)

