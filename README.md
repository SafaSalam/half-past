# Half Past

A 3D website for a café whose menu changes with the hour.

Pick one of four drinks and it flies in and pours itself. The same glass then travels the whole page: it bursts open to
show what’s inside, refills with the menu item you point at, holds the drink you build, slides a café from day to night,
pours your latte art, and finally tips over and floods the last screen.

```bash
npm install
npm run dev
```

- `src/lib`: the clock, recipes, order and the drink’s path down the page. No 3D here; covered by `npm test`.
- `src/scene/objects.ts`: the cup, spoon and beans, all modelled in code.
- `src/scene/topping.ts`: cream, sauce, straws, ice and the flying ingredients.
- `src/scene/glass.ts`: the glass and the drink that pours into it.
- `src/scene/latte.ts`: the fluid solver behind the latte art.
- `src/scene/stream.ts`: the thread of liquid that falls when the glass tips.
- `src/scene/stage.ts`: camera, light and motion.
- `src/flood.ts`: the waves in the last section.
- `src/main.ts`: connects the page to the scene.

The photographs in `src/img` were generated with Higgsfield, except the picker thumbnails, which are renders of the 3D drinks.

Half Past is a concept. The address, phone number, menu and prices are samples, and orders go nowhere.
