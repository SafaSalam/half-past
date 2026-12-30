# Half Past

A 3D website for a café whose menu changes with the hour.

A realistic cup of coffee sits in window light that moves with the hour. Change the time to change the light and
the menu, build a drink that pours itself, and draw latte art.

```bash
npm install
npm run dev
```

- `src/lib`: the clock, light, recipes and order. No 3D here; covered by `npm test`.
- `src/scene/objects.ts`: the table, cup, spoon and beans, all modelled in code.
- `src/scene/glass.ts`: the glass and the drink that pours into it.
- `src/scene/latte.ts`: the fluid solver behind the latte art.
- `src/scene/stage.ts`: camera, window light and lamp.
- `src/main.ts`: connects the page to the scene.

The photographs in `src/img` were generated with Higgsfield.

Half Past is a concept. The address, phone number, menu and prices are samples, and orders go nowhere.
