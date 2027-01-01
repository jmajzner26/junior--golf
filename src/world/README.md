# Road to D1 courses

Choose **Play 18 holes** on the main menu. Select a venue, tee, pin and starting hole. Hole 1 plays the full round. A later start plays through 18. The existing scorecard advances the round. Quick Play uses Highland Brook.

**Tour Courses** opens the career circuit. The annual event week and tier map to a stable host in `src/gameplay/venues.ts`. Each course has four par 3s, ten par 4s and four par 5s. Nine-hole events play the front nine. Additional rounds at the same tournament move tees and pins on the original terrain. Career events load one hole at a time. The browser and scorecard share the same hole plans as the AI and tournament engine.

`src/gameplay/courseTerrain.ts` provides the tour renderer and ball simulation with the same one-meter grid, triangle diagonal, water heights and tree positions. The grid and tree index are populated on demand and released on teardown. Run `npm test` to check the host assignments, routing and hazard diversity, tee and pin placement and sample mesh intersections.

## Reusing the generator

The compact scorecards live in `routings.ts`. Each row in a routing gives the hole name, par, championship yardage, signed bend in meters, turning point in yards, nominal rise in meters, fairway width in meters, water layout, green shape and signed bunker yardages. Negative bunker positions are on the left. The six green shapes control the axis, aspect, contours and guarding sand. Ratings and slopes are fictional. The displayed yardage is from the selected tee to the green center. The HUD gives the current distance to the selected cup.

```ts
import { generateCourse } from './generator.ts'
import { routings } from './routings.ts'
import { createGame } from '../engine/game.ts'

const club = generateCourse(routings[1], 0, 1)
const match = createGame(club, golfer, 0, club.weather)
```

The last two arguments of `generateCourse` are zero-based tee and pin indices. The resulting course and its holes satisfy the shared contracts. Save the course ID and hole number, then reconstruct from the routing. No clock or external randomness participates in hole generation. The default venue wind is constant for a round and respects the wind preference in Settings.

Only the most recently sampled design retains a grid and an indexed tree list. Terrain samples populate rows lazily. The renderer builds half-meter tiles for the selected hole with the same Float32 heights and diagonals as the physics sampler. Each new course uses the same trees for rendering and collisions. Distant rocks, buildings, fences and boats are scenery. Highland Brook retains its special bridge deck profiles and decorative groves.

## Verification

Run `npm ci`, `npm test` and `npm run build`. Use `npm run dev` to play locally. For a course release, also run both of the following from the project root.

- `node --experimental-strip-types src/world/validate.mjs` plays each combination of course, hole, tee and cup through the engine using the advanced bag, the venue weather, the shot planner and centered strikes. It checks tagged surfaces and listens for hole completion.
- `node --experimental-strip-types src/world/mesh-check.mjs` intersects the actual rendered terrain at every tee and cup plus twelve additional points on each hole. It compares those heights with the physics query.
