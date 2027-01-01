# Road to D1

The first playable build is a single practice hole at the fictional Pine Valley course. The career, tournament and scholarship types are integration points. There is no career progression yet.

## Run and play

Use Node 22.18 or later. Run `npm ci` for a fresh checkout, then `npm run dev`. Run `npm test` for deterministic Node tests. Run `npm run build` for a TypeScript check, Vite production bundle and a self-contained `dist/Road-to-D1.html`. Use `npm run preview` to serve the normal build. WebGL 2 is required. Keep the portable build script in sync if you split the JS entry or add external assets.

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Aim | A / D or left / right | Arrows around Aim |
| Face the cup | — | Center crosshair |
| Select club | Q / E | Arrows around the club |
| Power | W / S or up / down | Slider |
| Hit | Space | Swing or Putt |
| Reset | — | Circular arrow or Play again |

The game suggests club, power and direction after each shot. Carry is the estimated flight distance before roll on a normal lie. The putter shows estimated green roll in feet. The flag is pulled inside 14 meters for a clear putt. A penalty adds one stroke and returns the player to the previous lie.

## Ownership and dependency direction

| Owner | Paths | Responsibility |
| --- | --- | --- |
| Gameplay | src/shared, src/physics, src/gameplay, src/engine, src/main.tsx, tests, scripts and root configuration | Contracts, match lifecycle, input validation, simulation, integration and builds |
| World | src/world, src/graphics, src/animations, src/audio | Terrain generation, scenery, cameras, character motion, effects and sound |
| Career | src/ui, src/career, src/data | Screens, equipment, progression, schedules and tournament results |

Keep domain types independent of React and Three.js. The temporary adapters in `src/engine/demo` leave both other developers' directories available. The composition root is `src/main.tsx`. Replace fixture, HUD and renderer imports when their permanent counterparts are ready.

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

1. The ready phase starts on the tee. `recommend` in src/gameplay/setup.ts chooses the shortest suitable club, estimates power, and points at the pin.
2. `game.configure({clubId, bearing, power})` accepts a partial patch while ready. Invalid clubs and nonfinite values are rejected. Power is clamped to 0.01 through 1.
3. `game.hit(timing)` commits one stroke, locks input and emits shotStarted. A future swing meter can pass a signed error from -1 through 1. The default is zero.
4. Call `game.advance(seconds)` from **one** clock. The temporary view runs at 1.5 times real time and clamps long frame gaps. The simulation samples at 120 Hz independent of rendering. The engine emits landed upon passing the first contact frame, including when frames were skipped.
5. On settlement, the engine writes lastShot, ball, strokes and the next recommendation. A holed shot changes phase to complete. The engine emits shotEnded and then holeCompleted if applicable.
6. `game.restart()` cancels playback, resets the current hole and emits restarted. It preserves the separate practice record.

## Events

Subscribe with `const off = game.on('shotEnded', result => ...)` and call `off()` on teardown. Notifications are synchronous. Read live ball positions from the store for animation. Schedule any match replacement after event dispatch.

| Event | Payload and typical consumer |
| --- | --- |
| shotStarted | ShotInput for swing animation and impact audio |
| landed | GolfBall at first ground contact for terrain effects. Putts skip this event |
| shotEnded | ShotResult with carry, total displacement, duration, penalty and final ball |
| holeCompleted | courseId, holeId, strokes, par for a scorecard or tournament controller |
| restarted | holeId for resetting overlays and effects |

## Terrain and shots

Provide a pure, fast `hole.terrain.sample(x,z)` returning ground height in meters and a surface at every coordinate, including outside the course. Optional positive resistance overrides surface deceleration in m/s². The sample must agree with tee and pin positions. Mark the cup area as green. The fixture paints the playing surface using the same query as the simulation. Trees are decorative. Its minimap and flat mesh are specific to this hole.

`src/physics/shot.ts` calculates a bounded path at impact, then the engine plays it back. Air shots use gravity, launch angle, range, lie and horizontal wind. Landing converts flight into a calibrated roll. Putts start directly in rolling motion. Rolling uses surface friction and follows ground height. The cup tests the traveled segment, ball clearance and approach speed. The ball must cross the capture radius at 1.55 m/s or less. Water and out-of-bounds landings use stroke and distance. The demo omits spin, aerodynamic lift, slope acceleration and tree collisions. Future physics can keep the same path/result boundary.

## Integrating replacements

- World developer supplies a Course and replaces `mountView` in the demo. Use the ball center for the mesh, sample height for shadows and keep visual scaling separate from the physical radius. Return a disposer for rendering and event subscriptions. Move advance to the main loop if the new renderer does not drive it.
- UI developer mounts the replacement HUD with the same Game instance. Use selectors for scores and controls. Issue commands instead of mutating the ball. Bind keyboard shortcuts in one place. Supply a nonempty bag with unique club IDs, positive ranges, nonnegative rollouts, a putter with zero launch, and flight angles between zero and π/2.
- Career developer listens for holeCompleted, records one score, then creates a new match with the next hole index. Store serializable IDs and results. Terrain functions and GPU objects must be reconstructed. Practice bests live in IndexedDB database road-to-d1-practice, version 1, object store best, keyed by course ID and hole ID. A failed save leaves play available.
- The offline setup uses official Zustand v5.0.8 vanilla and React modules under vendor/zustand, with upstream source and MIT license. The local dependency ships compiled JS and declarations. To use the full distribution when registry access is available, install zustand@5.0.8 and refresh the lockfile. Existing imports use its standard entry points.

