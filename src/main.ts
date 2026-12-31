import '@fontsource-variable/instrument-sans/wdth.css';
import './style.css';
import { digital, isOpen, phaseAt, startingTime, type Phase } from './lib/time';
import { ACTS, END, INSIDE, journey, smooth, STORY } from './lib/day';
import { adjust, amount, itemPrice, MENU, money, nameDrink, POURS, priceOf, room, toggleIce, volume, type Pour, type Recipe } from './lib/drinks';
import { addLine, changeQty, count, loadOrder, saveOrder, total } from './lib/order';
import type { Shot, Stage } from './scene/stage';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), text ? { textContent: text } : {}, props);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEYS: Phase[] = ['morning', 'midday', 'afternoon', 'night'];

let stage: Stage | null = null;

/* The hour */
const time = startingTime(new Date());
let phase = phaseAt(time);
$('status').textContent = isOpen(time) ? `We’re open now, and the ${MENU[phase].title.toLowerCase()} menu is on.` : 'We’re closed right now, and open again at seven in the morning.';
function setPhase(p: Phase) { phase = p; drawMenu(); onScroll(); }

/* One drink at a time: pick it, and it follows the page */
let chosen = KEYS.indexOf(phase);
const signature = ACTS.map((a) => MENU[a.phase].items.find((i) => i.name.toLowerCase() === a.words.join(' ').toLowerCase())!);
const words = ACTS.map((a) => {
  const w = el('div');
  w.style.setProperty('--n', String(Math.max(...a.words.map((x) => x.length))));
  w.append(el('span', a.words[0]), el('span', a.words[1])); $('words').append(w);
  return w;
});
const picks = ACTS.map((_, i) => {
  const b = el('button', '', { type: 'button', onclick: () => choose(i) }), pic = el('span');
  pic.style.backgroundPosition = `${(i * 100) / 3}% 0`; b.append(pic); b.setAttribute('aria-label', signature[i].name); $('picks').append(b);
  return b;
});
const tale = $('tale').textContent!.split(' ').map((w) => el('span', `${w} `));
$('tale').replaceChildren(...tale);
function choose(i: number, now = false) {
  chosen = i; phase = ACTS[i].phase;
  const item = signature[i], name = item.name.toLowerCase();
  $('pick-name').textContent = item.name; $('pick-price').textContent = `${money(itemPrice(item))}, on the ${MENU[phase].title.toLowerCase()} menu`;
  $('inside-title').textContent = `Inside ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
  $('parts').replaceChildren(...ACTS[i].inside.map(([t, d]) => { const x = el('div'); x.append(el('dt', t), el('dd', d)); return x; }));
  picks.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  words.forEach((w, n) => w.classList.toggle('on', n === i));
  stage?.choose(i, now); drawMenu(); onScroll();
}
$('pick-add').onclick = () => add(signature[chosen].name, itemPrice(signature[chosen]));

/* Menu */
for (const p of KEYS) {
  const b = el('button', MENU[p].title, { type: 'button' });
  b.dataset.phase = p; b.onclick = () => setPhase(p);
  $('phases').append(b);
}
function drawMenu() {
  const m = MENU[phase], row = KEYS.indexOf(phase);
  $('see-menu').textContent = `See the ${m.title.toLowerCase()} menu`;
  $('menu-until').textContent = m.until;
  document.querySelectorAll<HTMLElement>('#phases button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.phase === phase)));
  $('items').replaceChildren(...m.items.map((i, n) => {
    const li = el('li'), pic = el('div', '', { className: 'pic' }), foot = el('div', '', { className: 'foot' });
    // One sheet of sixteen photographs: a row for each menu, a column for each item
    pic.style.backgroundPosition = `${(n * 100) / 3}% ${(row * 100) / 3}%`;
    const b = el('button', 'Add', { type: 'button' }); b.setAttribute('aria-label', `Add ${i.name} to the order`);
    b.onclick = () => add(i.name, itemPrice(i));
    foot.append(b);
    if ('recipe' in i) {
      const c = el('button', 'Customise', { type: 'button', className: 'link' }); c.setAttribute('aria-label', `Customise the ${i.name}`);
      c.onclick = () => { setRecipe(i.recipe, true); $('make').scrollIntoView(); };
      foot.append(c);
    }
    const name = el('h3', i.name); name.append(el('span', money(itemPrice(i))));
    li.append(pic, name, el('p', i.note), foot);
    return li;
  }));
}

/* Build a drink */
let recipe: Recipe = { pours: [], ice: false };
const MAKER: Pour[] = ['espresso', 'milk', 'foam', 'water', 'chocolate', 'turmeric', 'orange', 'tonic'];
const rows = MAKER.map((p) => {
  const row = el('div', '', { className: 'pour' }), out = el('output'), name = POURS[p].label;
  const less = el('button', '−', { type: 'button' }), more = el('button', '+', { type: 'button' });
  less.setAttribute('aria-label', `Less ${name.toLowerCase()}`); more.setAttribute('aria-label', `More ${name.toLowerCase()}`);
  less.onclick = () => setRecipe(adjust(recipe, p, -1)); more.onclick = () => setRecipe(adjust(recipe, p, 1));
  row.append(el('span', name), less, out, more);
  $('pours').append(row);
  return { p, row, less, more, out };
});
function setRecipe(r: Recipe, fresh = false) {
  recipe = r;
  stage?.showDrink(r, fresh);
  $('drink-name').textContent = nameDrink(r);
  $('room').textContent = room(r) > 0 ? `${volume(r)} ml, room for ${room(r)} more` : `${volume(r)} ml, the glass is full`;
  for (const x of rows) { const ml = amount(r, x.p); x.out.textContent = ml ? `${ml} ml` : '0'; x.row.classList.toggle('on', ml > 0); x.less.disabled = !ml; x.more.disabled = room(r) < POURS[x.p].step; }
  $('ice').setAttribute('aria-pressed', String(r.ice)); $<HTMLButtonElement>('ice').disabled = toggleIce(r) === r;
  const b = $<HTMLButtonElement>('add-drink'); b.disabled = !volume(r); b.textContent = volume(r) ? `Add to order, ${money(priceOf(r))}` : 'Add to order';
}
$('ice').onclick = () => setRecipe(toggleIce(recipe));
$('empty').onclick = () => setRecipe({ pours: [], ice: false });
$('add-drink').onclick = () => add(nameDrink(recipe), priceOf(recipe));

/* Order */
let order = loadOrder();
let toastTimer = 0;
function toast(s: string) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => $('toast').classList.remove('on'), 2200); }
function add(name: string, price: number) { order = addLine(order, name, price); $('placed').textContent = ''; drawOrder(); toast(`${name} added to your order`); }
function drawOrder() {
  saveOrder(order);
  $('order-count').textContent = count(order) ? `(${count(order)})` : '';
  $('sum').textContent = money(total(order));
  $('checkout').hidden = !order.length;
  $('lines').replaceChildren(...order.map((l, i) => {
    const li = el('li'), name = el('div', l.name); name.append(el('small', money(l.price)));
    const less = el('button', '−', { type: 'button' }), more = el('button', '+', { type: 'button' });
    less.setAttribute('aria-label', `One less ${l.name}`); more.setAttribute('aria-label', `One more ${l.name}`);
    less.onclick = () => { order = changeQty(order, i, -1); drawOrder(); }; more.onclick = () => { order = changeQty(order, i, 1); drawOrder(); };
    li.append(name, less, el('span', String(l.qty)), more);
    return li;
  }));
  if (!order.length && !$('placed').textContent) $('lines').append(el('li', 'Your order is empty. Add something from the menu to start.', { className: 'none' }));
}
const dialog = $<HTMLDialogElement>('order');
$('open-order').onclick = () => {
  const from = isOpen(time) ? time : 7;
  $('pickup').replaceChildren(...[0.25, 0.5, 0.75, 1, 1.5, 2].map((d) => from + d).filter((t) => t <= 23).map((t) => el('option', digital(t))));
  if (!$('pickup').children.length) $('pickup').append(el('option', '7:15 am'));
  $('placed').textContent = ''; drawOrder(); dialog.showModal();
};
$('close-order').onclick = () => dialog.close();
dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
$('place-order').onclick = () => {
  $('placed').textContent = `It would be ready at ${$<HTMLSelectElement>('pickup').value}. This is a concept site, so nothing was sent or charged.`;
  order = []; drawOrder();
};

/* Latte art */
const TOOLS: [string, string | null][] = [['Milk', '#fff6e8'], ['Pick', null]];
let tool: string | null = TOOLS[0][1];
TOOLS.forEach(([name, color], i) => {
  const b = el('button', name, { type: 'button' });
  b.setAttribute('aria-pressed', String(!i));
  b.onclick = () => { tool = color; $('jugs').childNodes.forEach((n) => (n as HTMLElement).setAttribute('aria-pressed', String(n === b))); };
  $('jugs').append(b);
});
([['Heart', 'heart'], ['Rosetta', 'rosetta'], ['Clear', 'plain']] as const).forEach(([label, kind]) => $('arts').append(el('button', label, { type: 'button', className: 'button quiet', onclick: () => void stage?.art(kind) })));

type Point = { x: number; y: number };
function stroke(a: Point, b: Point, color: string | null, force = 2) {
  const n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.012)));
  for (let i = 1; i <= n; i++) stage!.pour(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, ((b.x - a.x) / n) * force, ((b.y - a.y) / n) * force, color);
}
const pad = $('pad');
let last: Point | null = null;
pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); last = stage!.coffeeAt(e.clientX, e.clientY); if (last) stroke(last, last, tool); };
pad.onpointermove = (e) => { if (!last) return; const s = stage!.coffeeAt(e.clientX, e.clientY); if (s) { stroke(last, s, tool); last = s; } };
pad.onpointerup = pad.onpointercancel = () => { last = null; };

/* Opening hours */
const HOURS: Record<Phase, string> = { morning: '7 to 11 am', midday: '11 am to 3 pm', afternoon: '3 to 7 pm', night: '7 to 11 pm' };
$('hours').append(...KEYS.flatMap((p) => [el('dt', `${MENU[p].title} menu`), el('dd', HOURS[p])]));

/* The canvas sits behind the page; whichever clear section is in view picks the shot, and the scroll plays the day */
const SHOTS: [string, Shot][] = [['top', 'day'], ['make', 'glass'], ['art', 'above']];
function onScroll() {
  let best = 0, under = false;
  const t = Math.max(0, -$('top').getBoundingClientRect().top / innerHeight), style = document.documentElement.style;
  $('words').hidden = t > 0.9;
  if (t < END + 1) {
    stage?.setDay(Math.min(END, t));
    style.setProperty('--off', smooth(0.08, 0.85, t).toFixed(3)); style.setProperty('--open', smooth(0.35, 1, journey(t, true).open).toFixed(3));
    const lit = smooth(-0.2, 1.2, (t - 0.66) / 0.85) * tale.length;
    tale.forEach((w, i) => w.classList.toggle('lit', calm || i < lit));
  }
  document.body.dataset.tone = t > STORY - 0.5 && t < INSIDE - 0.35 ? 'story' : t < END - 0.5 ? ACTS[chosen].phase : phase;
  for (const [id, shot] of SHOTS) {
    const r = $(id).getBoundingClientRect(), seen = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
    if (seen > best) { best = seen; stage?.setShot(shot, shot === 'day' ? 0 : Math.max(-1, Math.min(1, -r.top / innerHeight))); }
    if (r.top <= 36 && r.bottom > 36) under = true;
    if (shot === 'above') pad.hidden = !stage || Math.abs(r.top) > innerHeight * 0.3;
  }
  if (stage) stage.active = best > 0;
  document.body.classList.toggle('over', under);
}
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);

function connect(s: Stage) {
  s.onFrame(() => {
    if (pad.hidden) return;
    const c = s.circle();
    pad.style.left = `${c.x}px`; pad.style.top = `${c.y}px`; pad.style.width = pad.style.height = `${c.r * 2}px`;
  });
}
const first = MENU[phaseAt(time)].items[0];
if ('recipe' in first) setRecipe(first.recipe, true);
drawOrder(); choose(chosen, true);

/* The page works at once; the 3D arrives behind it */
async function load3D() {
  const canvas = $<HTMLCanvasElement>('scene');
  try {
    const [{ createStage }] = await Promise.all([import('./scene/stage'), document.fonts.load("700 40px 'Instrument Sans Variable'")]);
    stage = createStage(canvas, calm);
    connect(stage);
    stage.showDrink(recipe, true); stage.choose(chosen, true); onScroll();
    await stage.start();
    canvas.classList.add('ready');
  } catch (e) {
    console.warn('3D is unavailable, showing the page without it.', e);
    stage = null; canvas.hidden = true;
  }
}
requestAnimationFrame(() => setTimeout(load3D));
