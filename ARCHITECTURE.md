# Road to D1

`src/main.tsx` mounts `CareerApp`, the single React root. It offers career play, the driving range from the career Practice tab, individual drills, Highland Brook, four featured 18-hole courses and 66 tournament venues. A career stores the player, their weekly plan, equipment, circuit, results, rankings inputs and college relationships.

## Run and play

Use Node 22.18 or later. Run `npm ci` for a fresh checkout, then `npm run dev`. Run `npm test` for deterministic Node tests. Run `npm run build` for a TypeScript check, Vite production bundle and a self-contained `dist/Road-to-D1.html`. Use `npm run preview` to serve the normal build. WebGL 2 is required. Keep the portable build script in sync if you split the JS entry or add external assets.

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Aim | A / D or left / right | Arrows around Aim |
| Face the cup | R | Center crosshair |
| Select club | Q / E | Arrows around the club |
| Target distance or power | W / S or up / down | Power slider or shot planner |
| Start, lock power, strike | Space three times | Click the course or swing control three times |
| Cancel swing | Esc | Cancel swing |
| Shot type and shape | C and Z / X | Shot planner |
| Sky View, target, overview, broadcast | V, F, M, B | Camera controls |
| Reset | — | Circular arrow or Play again |

Aiming and the shot planner show a forecast. The actual second click sets power and the third determines strike timing. The simulation uses meters internally, the HUD shows yards and feet. Use Skip flight to settle a committed shot immediately. In career play, select Every shot to play consecutive tournament holes, then post the results to advance the week.

## Ownership and dependency direction

| Owner | Paths | Responsibility |
| --- | --- | --- |
| Gameplay | src/shared, src/physics, src/gameplay, src/engine, src/main.tsx, tests, scripts and root configuration | Contracts, match lifecycle, input validation, simulation, integration and builds |
| World | src/world, src/graphics, src/animations, src/audio | Terrain generation, scenery, cameras, character motion, effects and sound |
| Career | src/ui, src/career, src/data | Screens, equipment, progression, schedules and tournament results |

Keep domain types independent of React and Three.js. `src/ui/CareerApp.tsx` composes the career, featured course picker, tournament course book and HUD. `src/graphics/view.ts` attaches the 3D scene to the HUD. The demo renderer still supports putting drills.

## Shared contracts

`src/shared/index.ts` exports the following contracts. Add optional fields for backward-compatible extensions and coordinate changes to required fields.

| Types | Meaning |
| --- | --- |
| Point, Vector3, SurfaceType, Ground, Terrain | Horizontal coordinates, spatial vectors, surface union and ground sampling |
| Course, Hole, Weather | Ordered hole list, local tee and pin positions, terrain and wind in m/s |
| Golfer, PlayerAttributes, GolfClub | Stable identity, skill ratings and bag. Range is carry for flight clubs and roll for putters |
| GolfBall, ShotInput, ShotResult | Center position, velocity, motion, lie, controls and final shot statistics |
| Tournament, Career | Event metadata, season, golfer, finishes and optional scholarship offers |
| GameState, GameEvents | Live snapshot and typed notification payloads |

Locations are in meters. Time is seconds. Positive Y is up, the tee faces negative Z and positive bearings turn right toward positive X. Angles are radians. Use the conversion helpers in `src/shared/units.ts` at data import and presentation boundaries. The fixture imports yardages once. Avoid converting display strings back into physics data.

## Match state and commands

`createGame(course, golfer, holeIndex, weather)` creates one isolated match with a vanilla Zustand store. Hole index defaults to zero, wind defaults to calm. Observe the store using `game.store.getState()`, `game.store.subscribe(listener)` or React's `useStore(game.store, selector)`. The public store omits setState. Treat all snapshots and event payloads as immutable.

1. The ready phase starts on the tee. `recommend` suggests club, power and direction. `addressPlan` checks predicted water and out-of-bounds finishes for safer routes. Explicit player adjustments retain their chosen line.
2. `game.configure({clubId, bearing, power})` accepts a partial patch while ready. Invalid clubs and nonfinite values are rejected. Power is clamped to 0.01 through 1.10. `game.targetDistance(meters)` searches reachable power settings with the same flight and terrain model.
3. `game.swingClick()` samples a monotonic millisecond clock, using `performance.now()` by default. It starts the backswing, locks power and then launches on impact. `cancelSwing()` returns to address before impact. `game.hit(timing)` supports noninteractive simulations.
4. `mountView` drives `game.advance(seconds)` from a single rendering clock after the impact pose. Physics samples at 240 Hz independently. Crossing the first contact frame triggers `landed` even when the view skips frames.
5. On settlement, the engine writes lastShot, ball, strokes and the next recommendation. A holed shot changes phase to complete. The engine emits shotEnded and then holeCompleted if applicable.
6. `game.restart()` cancels playback, resets the current hole and emits restarted. It preserves the separate practice record.

## Events

Subscribe with `const off = game.on('shotEnded', result => ...)` and call `off()` on teardown. Notifications are synchronous. Read live ball positions from the store for animation. Schedule any match replacement after event dispatch.

| Event | Payload and typical consumer |
| --- | --- |
| backswing, downswing, swingCancelled | SwingMeter snapshots for the meter and character |
| impact, followThrough | SwingMeter with resolved strike |
| shotStarted | ShotInput for swing animation and impact audio |
| landed | GolfBall at first ground contact for terrain effects. Putts skip this event |
| shotEnded | ShotResult with carry, total displacement, duration, penalty and final ball |
| holeCompleted | courseId, holeId, strokes, par for a scorecard or tournament controller |
| restarted | holeId for resetting overlays and effects |

## Terrain and shots

Provide a pure, fast `hole.terrain.sample(x,z)` returning ground height in meters and a surface at every coordinate. Optional positive resistance overrides deceleration in m/s². `TourTerrain` uses the same triangulated surface for rendering, prediction and simulation. Supply `treesNear` for indexed tree colliders. `venue` resolves the tournament and round index to one playable hole, keeping the terrain separate from the serializable scorecard.

`src/physics/shot.ts` computes a bounded path at impact. Flight includes gravity, drag, lift, wind and spin decay. Ground contact includes bounces, slopes, surface resistance and cup entry. Water triggers penalty relief. Out of bounds requires stroke and distance. `dropOptions` and `takeDrop` let players select alternatives without charging twice.

## Practice and career saves

`drivingRange()` sets `Course.practiceRange`. Settlement emits `shotEnded`, retains the chosen club and returns to the tee without scoring a hole. `practiceShot` checks the first landing point, credits three distinct clubs in the center lane and awards two confidence points once per week. Weekly progress lives in `Season.rangeClubs`.

`CareerApp` commits a tournament hole through `step` exactly once on `holeCompleted`. The live card controls continuation, cuts and playoffs. `advance` publishes results, updates rankings and evaluates recruiting eligibility. In-flight shots and unfinished holes are temporary. IndexedDB database `road-to-d1-careers` uses database version 1, career records at schema version 3, and stores `slots` and `settings`. Writes compare the prior timestamp inside the same transaction. Invalid or future records reserve their slots. A storage failure leaves the current session in memory.

## Integrating replacements

- World code supplies a Course and a view disposer. Use the ball center for the mesh and sample height for shadows. Avoid adding a visual bounce over the simulated bounce. Keep the animation loop and event subscriptions scoped to the active match.
- UI developer mounts the replacement HUD with the same Game instance. Use selectors for scores and controls. Issue commands instead of mutating the ball. Bind keyboard shortcuts in one place. Supply a nonempty bag with unique club IDs, positive ranges, nonnegative rollouts, a putter with zero launch, and flight angles between zero and π/2.
- Career developer listens for holeCompleted, records one score, then creates a new match with the next hole index. Store serializable IDs and results. Terrain functions and GPU objects must be reconstructed. Practice bests live in IndexedDB database road-to-d1-practice, version 1, object store best, keyed by course ID and hole ID. A failed save leaves play available.
- The offline setup uses official Zustand v5.0.8 vanilla and React modules under vendor/zustand, with upstream source and MIT license. The local dependency ships compiled JS and declarations. To use the full distribution when registry access is available, install zustand@5.0.8 and refresh the lockfile. Existing imports use its standard entry points.

