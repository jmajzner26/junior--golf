# Road to D1

Play Highland Brook, a 420-yard par 4 with a three-click swing. Press Space or click the course to start, set power and time impact. Use A/D to aim, Q/E to change clubs and Escape to cancel.

Use Node 22.18+ or 24. Run npm ci, npm test, npm run build and npm run dev. The main entry combines the swing engine, Highland Brook renderer, terrain, practice HUD and scorecard. The engine demo remains available as a fixture. The production bundle in dist includes a self-contained Road-to-D1.html.

## Deployment

Connect jmajzner26/junior--golf to Vercel with the repository root as the project directory and main as production. The checked-in vercel.json runs tests and builds the game before publication. See AGENTS.md for coordination across workspaces.
