# Highland Brook

Run npm run dev for local play and npm run build for production. npm test includes the terrain checks.

## Integration

Import course from src/world/course.ts in the composition root and keep the golfer supplied by gameplay. Use mountView from src/graphics/view.ts in the HUD. It owns game.advance and returns a disposer. The map can import center, width, length and bunkers from the course module. The launcher draws approximate pond outlines for the demo map. For a custom overview, sample the terrain directly.

Coordinates are metres, s = -z. The course mesh and terrain query share a half-metre grid, the same triangle diagonal and float32 heights. Wooden bridge decks use a separate linear profile. Paths, bridges and grass cuts use the existing rough surface with resistance overrides. Only ground and decks affect collisions. Vegetation, railing and architecture are decorative. Terrain outside play returns out with a clamped border height beyond the grid.

The renderer uses instanced vegetation and props, distance-based tree detail, frustum culling, baked tree and object shading and a capped pixel ratio. Benchmark on target hardware before setting a frame-rate guarantee.

