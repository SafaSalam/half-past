# Half Past

A 3D website for a café whose menu changes with the hour.

Pick one of four drinks and it flies in and pours itself. Scroll, and it follows the page, then bursts open to show
what’s inside. Below that are the full menu, a drink builder and latte art you can draw.

```bash
npm install
npm run dev
```

- `src/lib`: the clock, recipes, order and the drink’s path down the page. No 3D here; covered by `npm test`.
- `src/scene/objects.ts`: the cup, spoon and beans, all modelled in code.
- `src/scene/topping.ts`: cream, sauce, straws, ice and the flying ingredients.
- `src/scene/glass.ts`: the glass and the drink that pours into it.
- `src/scene/latte.ts`: the fluid solver behind the latte art.
- `src/scene/stage.ts`: camera, light and motion.
- `src/main.ts`: connects the page to the scene.

The photographs in `src/img` were generated with Higgsfield, except the picker thumbnails, which are renders of the 3D drinks.

Half Past is a concept. The address, phone number, menu and prices are samples, and orders go nowhere.
