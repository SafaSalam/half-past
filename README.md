# Half Past

A 3D website for a café whose menu changes with the hour.

The café is a giant coffee cup on a saucer. Drag the sun to change the hour, scroll inside to the bar,
build a drink that pours itself, then pour latte art on the roof.

```bash
npm install
npm run dev
```

- `src/lib`: the clock, sky palette, recipes and order. No 3D here; covered by `npm test`.
- `src/scene`: the Three.js world. Every model is made in code, so there are no asset files.
- `src/scene/latte.ts`: the fluid solver behind the latte art.
- `src/main.ts`: connects the page to the world.

The menu pictures in `src/menu.webp` were generated with Higgsfield.

Half Past is a concept. The address, phone number and menu are samples, and orders go nowhere.
