import '@fontsource-variable/instrument-sans/wdth.css';
import './style.css';
import { digital, isOpen, phaseAt, snapTime, startingTime, type Phase } from './lib/time';
import { isDark } from './lib/light';
import { adjust, amount, itemPrice, MENU, money, nameDrink, POURS, priceOf, room, toggleIce, volume, type Pour, type Recipe } from './lib/drinks';
import { addLine, changeQty, count, loadOrder, saveOrder, total } from './lib/order';
import type { Shot, Stage } from './scene/stage';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), text ? { textContent: text } : {}, props);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEYS: Phase[] = ['morning', 'midday', 'afternoon', 'night'];
const STARTS: Record<Phase, number> = { morning: 8.5, midday: 12, afternoon: 16.5, night: 20 };

let stage: Stage | null = null;

/* The hour */
let time = startingTime(new Date());
let phase: Phase | null = null;
const LEADS: Record<Phase, string> = {
  morning: 'The morning menu is on until eleven: flat whites, cortados and cardamom buns.',
  midday: 'The midday menu is on until three: iced lattes, espresso tonics and toasted sandwiches.',
  afternoon: 'The afternoon menu is on until seven: cappuccinos, mochas and honey cake.',
  night: 'The night menu is on until eleven: hot chocolate, golden milk and olive oil cake.',
};

function setTime(t: number, now = false) {
  time = snapTime(t);
  $('digital').textContent = digital(time);
  const input = $<HTMLInputElement>('hour');
  input.value = String(time); input.setAttribute('aria-valuetext', digital(time));
  input.style.setProperty('--at', `${((time - 6) / 18) * 100}%`);
  document.body.classList.toggle('dark', isDark(time));
  stage?.setTime(time, now);
  const next = phaseAt(time);
  $('status').textContent = isOpen(time) ? LEADS[next] : 'We’re closed right now, and open again at seven in the morning.';
  if (next !== phase) { phase = next; drawMenu(); }
}
$('hour').addEventListener('input', (e) => setTime(+(e.target as HTMLInputElement).value));

/* Menu */
for (const p of KEYS) {
  const b = el('button', MENU[p].title, { type: 'button' });
  b.dataset.phase = p; b.onclick = () => setTime(STARTS[p]);
  $('phases').append(b);
}
function drawMenu() {
  const m = MENU[phase!], row = KEYS.indexOf(phase!);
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

/* The canvas sits behind the page; whichever clear section is in view picks the shot */
const SHOTS: [string, Shot][] = [['top', 'cup'], ['make', 'glass'], ['art', 'above']];
function onScroll() {
  let best = 0, under = false;
  for (const [id, shot] of SHOTS) {
    const r = $(id).getBoundingClientRect(), seen = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
    if (seen > best) { best = seen; stage?.setShot(shot, Math.max(-1, Math.min(1, -r.top / innerHeight))); }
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
  // On the first screen, passing the pointer over the cup stirs it gently
  let was: Point | null = null;
  $('top').addEventListener('pointermove', (e) => {
    if (calm || e.pointerType !== 'mouse') return;
    const at = s.coffeeAt(e.clientX, e.clientY);
    if (at && was) stroke(was, at, null, 0.7);
    was = at;
  });
}

setTime(time, true);
const first = MENU[phaseAt(time)].items[0];
if ('recipe' in first) setRecipe(first.recipe, true);
drawOrder(); onScroll();

/* The page works at once; the 3D arrives behind it */
async function load3D() {
  const canvas = $<HTMLCanvasElement>('scene');
  try {
    const { createStage } = await import('./scene/stage');
    stage = createStage(canvas, calm);
    connect(stage);
    stage.setTime(time, true); stage.showDrink(recipe, true); onScroll();
    await stage.start();
    canvas.classList.add('ready');
  } catch (e) {
    console.warn('3D is unavailable, showing the page without it.', e);
    stage = null; canvas.hidden = true;
  }
}
requestAnimationFrame(() => setTimeout(load3D));
