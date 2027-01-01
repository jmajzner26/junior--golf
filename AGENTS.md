# Road to D1

Use Node 22.18+ and npm. Run npm ci, npm test and npm run build. Use npm run dev for local play. Keep the server local.

## Ownership

- Gameplay lead owns project config, src/main.tsx, src/engine, src/physics, src/gameplay, src/shared, and engine tests. Temporary adapters in src/engine/demo can be swapped at the composition root.
- World developer owns src/world, src/graphics, src/animations and environment audio in src/audio.
- Career developer owns src/ui, src/career and src/data including equipment and tournaments.
- Coordinate shared contract changes with the gameplay lead. Preserve the other developers' files and avoid unrelated rewrites.

## Rules

- Read ARCHITECTURE.md before integrating. Use typed commands and events. Only the engine writes match state.
- Use meters, seconds, radians and a right-handed Y-up world with play toward negative Z. Convert to yards and feet for players.
- Keep physics deterministic and independent of React, Three.js, storage and wall time. Test new shot behavior.
- Query the same terrain for rendering and simulation. Do not read back meshes for collision.
- Clean up listeners, animation frames, database connections and GPU resources on teardown.
- Keep saves versioned. Never commit secrets, dependencies installed by npm or build outputs. Preserve licenses in vendor.


## Project release process

Use jmajzner26/junior--golf on GitHub as the shared source. Start each task from current main, preserve concurrent changes and work only on assigned files. For completed game changes, run npm ci, npm test and npm run build with Node 22.18+ or 24. Push the tested changes to GitHub and verify the corresponding Vercel deployment. Production follows main. Check the live URL for the same commit before reporting success. If access is missing or a check fails, report the blocker. Never force push or commit credentials, .vercel, node_modules or dist. Use Vercel for hosting.
