# Dopamine Land

An original Three.js playground of glossy abstract sculpture, generative sound, and tiny moments of joy.

## Run locally

```sh
npm install
npm run dev
```

## Production

```sh
npm run build
npm run preview
```

Vite outputs the static site into `dist/`. The Sites project identity is in `.openai/hosting.json`.

## Play

- Choose Acid Bloom, Liquid Candy, or Cosmic Drift. Each has a distinct scene and generative musical scale.
- Drag the scene to orbit; click to create particles and expanding ripples.
- “Take me in” removes the hero copy and centers the world.
- “Surprise me” chooses another world, intensity, and angle.
- The intensity slider adjusts motion and the musical density.
- Sound is off by default and begins only after a user gesture.
- Keyboard: `1` / `2` / `3` for worlds, `M` for sound, `Space` for a burst when the page has focus, `Escape` to leave immersive mode. Tabs support arrow, Home, and End keys.
- Motion respects `prefers-reduced-motion` and can be paused at any time.

All 3D geometry and audio are generated in the app. There are no stock images, model downloads, accounts, or tracking. The font is Space Grotesk, loaded from Google Fonts with a system fallback. Three.js and its postprocessing modules are bundled locally.
