# Road to D1

Start a junior career, enter tournaments, or play Highland Brook, a 420-yard par 4 with a three-click swing. Practice also offers five putting drills. Career saves are local to the browser.

Tour Courses lets you preview the 66 tournament venues, search by city or landscape, and start on any of 18 holes. Try Aspen Bend in Edmonton for an opening dogleg and an island green. Play 18 holes opens four additional courses with selectable tees and pins.

Press Space or click the course three times to start, set power and time impact. Use A/D to aim, Q/E to change clubs, W/S to adjust distance, C to cycle shot types, Z/X to shape shots, R to reset aim and Escape to cancel. Open the shot setup for trajectory, spin, green speed and optional tap-ins. F inspects the target and M shows the hole.

Use Node 22.18+ or 24. Run npm ci, npm test, npm run build and npm run dev. Tests cover gameplay, physics, careers, tournaments, animation, cameras and terrain. The main entry combines the career menu and on-course HUD with the gameplay engine, Highland Brook renderer and animated golfer. The putting drills use the practice terrain and its matching renderer. The production bundle in dist includes a self-contained Road-to-D1.html.

## Deployment

Connect jmajzner26/junior--golf to Vercel with the repository root as the project directory and main as production. The checked-in vercel.json runs tests and builds the game before publication. See AGENTS.md for coordination across workspaces.
