# Ball simulation

The simulation advances in 1/240 s steps. The engine plays the recorded frames, so frame rate and playback speed do not change the outcome. A stroke terminates at rest, cup capture or submersion. There is a 30-second safety limit for pathological inputs such as an infinite downhill plane.

## Equipment and progression

Use advancedBag(power) from src/gameplay/bag.ts for the fitted test set. Power 75 is the baseline. Speeds were fitted against first ground contact on flat, calm terrain at 15 °C and sea level. The putter is calibrated to 20 yards of green roll at full power. Distances, launch speeds, shaft lengths and angles are stored in meters, m/s, meters and radians. Spin inputs and telemetry are in rpm.

Pass a new golfer snapshot to game.updateGolfer between swings. The engine refits marked stock clubs when the power rating changes and recomputes both range and apex from the flight model. Other club sets can supply their own launch numbers. If ballSpeed is absent, the engine fits a speed to range, spin and launch.

## World integration

- Provide hole.terrain.sample(x,z) in world meters with Y up. Surface is the broad rendering category. The optional lie specifies firstCut, deepRough, drySand, wetSand, pineStraw or cartPath for more detailed contact. Keep sand as the surface for bunkers. Use a unique bunkerId to distinguish adjacent bunkers.
- Supply an exposure from zero for buried to one for sitting up. A grassy lie above 0.76 can be a flyer. Moisture and weather.rain use fractions. An optional resistance overrides rolling resistance in m/s². Slopes are sampled over a 10 cm baseline, so ground height should be continuous and free of decorative texture noise.
- Supply terrain.trees with stable world coordinates, ground elevation baseY, trunkRadius, height, crownBase above ground and crownRadius. Large courses can provide treesNear(x,z,radius) instead. Include intersecting canopies and return stable object references. Use the same locations as the visible trees. Trunks are swept cylinders and foliage uses ellipsoids.
- Mark water with surface water. Mark the full penalty area using penaltyArea red or yellow, including any playable bank. Unmarked water defaults to red. Return surface out beyond the playable boundary. Set noDrop on forbidden spots. The engine samples terrain during flight to track the last entry.
- Wind is horizontal velocity in m/s toward positive X and Z. Use weather.altitude for course elevation above sea level in meters. An explicit weather.airDensity in kg/m³ takes priority over temperature and altitude.

## Result and relief

ShotResult carries launch and landing angles, launch speed, initial spin rate, carry to first contact, total horizontal displacement, apex above launch, signed lateral miss relative to aim, bounces and tree impacts. A positive miss is right. Measured distances end at the physical finish before relief. The ball in game state is the current playable position.

Out of bounds uses stroke and distance. Water automatically applies a one-stroke drop, preferring a back-on-line spot. Dry marked ground permits play as it lies. Before another swing, game.dropOptions() lists candidate positions and costs. Call game.takeDrop(index) once to use a candidate. Mandatory penalties are credited when switching spots. Unplayable relief is optional outside penalty areas. A bunker exit on the line costs two strokes. This is a selection of sampled legal positions, with stationary placement and no drop animation or local rule overrides.

## Shot planning and putting

Use game.changeType(type) or game.cycleShot() for normal, punch, stinger, knockdown, chip, pitch, flop, explosion and putt. The selector suggests a wedge or putter for specialty shots. Use game.configure for clubId, bearing in radians, shape, trajectory and backspin. The last three values run from -1 through 0 to 1. Negative shape means draw for either hand. Positive trajectory means higher and positive backspin adds spin.

Call game.targetDistance(meters) to solve for a finish distance with the current club, aim and intent. GameState.estimate reports the perfect-contact carry, landing point, finish, rollout, requiredPower as a fraction, and reachable flag. Preview ignores cup capture and relief so the player can aim past the hole. Dispersion gives approximate lateral and longitudinal half-widths in meters at the shot bearing. Changing the delivery recomputes the prediction at the selected power. Target changes solve power again.

For putting, game.setPutting accepts stimp from 8 to 14 and autoTapIn. Defaults are 10 and false. A qualifying tap-in counts as a stroke and only launches if the simulation predicts capture within two feet on the green. The adaptive puttRange is the level reference distance at full pace on a dry Stimp 10 green. Drive a custom meter with swing.backswingMs, downswingMs, windowsMs and errorMs. Center the face indicator at errorMs zero on the third press.

Use game.readGreen(point) for one sample or game.greenGrid(center, radius, spacing) for a square grid. Defaults are the pin, 8 m radius and 0.5 m spacing. Samples run from negative to positive Z with X increasing within each row. Row width is twice floor(radius / spacing) plus one. Use surface to mask the grid. The height gradient is rise per meter, downhill is a horizontal unit vector or zero on level ground, slopePercent measures grade and resistance is local rolling deceleration in m/s². Refresh after a speed change. The demo draws grid lines and animates dots using these samples.

Cup capture estimates how far the rolling ball can fall while crossing the available chord of a 4.25-inch hole. ShotResult.cupOutcome reports center, edgeCatch, lipOut or rollOver when the ball encounters the cup. This approximates rim contact without simulating the flagstick or deformable turf.

## Verification

Run npm test for engine and physics tests and node --experimental-strip-types --test src/engine/swing.test.mjs for three-click regressions. The club tests compare simulated carries against independent yardage targets, with a 0.15 yard tolerance. The model uses approximate aerodynamic and surface coefficients. Calibration validates stock distances, not every real-world trajectory.

