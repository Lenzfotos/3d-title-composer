# 3D Title & Logo Composer

A browser-based tool for creating stylized text titles and logos with real depth,
materials, textures, and animation. Text and uploaded images coexist in a single
composable scene. Runs entirely client-side — no backend — and deploys to GitHub
Pages. MIT licensed.

## Features

- **Text** — extruded 3D type with bevels, multiple bundled fonts, size,
  multi-line, alignment.
- **Images** — upload SVG / PNG / JPG: flat-on-plane (lit, tiltable), normal-map
  relief (2.5D), and true extrusion from SVG paths or a traced PNG alpha
  silhouette.
- **Materials** — color, metalness, roughness, finish presets, texture and
  normal maps, plus a reference-image palette extractor (color-thief).
- **Composition** — multiple elements, click-to-select, on-canvas transform
  gizmo (move/rotate/scale), and a reorderable layers panel.
- **Animation** — spin / rise / shimmer presets, a keyframe timeline with manual
  editing (add/move/delete keys, add tracks), and WebM export.
- **Export** — transparent PNG at selectable resolution; WebM for animations.

## Tech

Vite + React + TypeScript, Three.js, troika-three-text / opentype.js, Zustand.

## Develop

```bash
npm install
npm run dev      # dev server
npm run build    # production build to dist/
node scripts/test-geometry.mjs    # headless geometry tests
node scripts/test-extrude.mjs
node scripts/test-animation.mjs
```

## Deploy

Pushing to `main` triggers the GitHub Actions workflow in
`.github/workflows/deploy.yml`, which builds and publishes `dist/` to GitHub
Pages.

## License

[MIT](LICENSE). Bundled fonts and dependencies are openly licensed — see
[NOTICES.md](NOTICES.md).
