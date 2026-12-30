import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/familjen-grotesk/index.css';
import './style.css';
import { digital, isOpen, phaseAt, snapTime, speakTime, startingTime, type Phase } from './lib/time';
import { css, INK_DARK, inkFor, moodAt } from './lib/palette';
import { adjust, amount, itemPrice, MENU, money, nameDrink, POURS, priceOf, room, toggleIce, volume, type Pour, type Recipe } from './lib/drinks';
import { addLine, changeQty, count, loadOrder, saveOrder, total } from './lib/order';
import { createWorld, type Spot, type World } from './scene/world';
import * as sound from './audio';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), text ? { textContent: text } : {}, props);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHASES: Record<Phase, number> = { morning: 7.5, midday: 11.5, afternoon: 15.5, night: 19.5 };
const KEYS = Object.keys(PHASES) as Phase[];

let world: World | null = null;
try { world = createWorld($<HTMLCanvasElement>('scene'), calm); } catch (e) {
  console.warn('3D is unavailable, showing the page without it.', e);
  $('scene').hidden = true;
}

/* The hour */
let time = startingTime(new Date());
let phase: Phase | null = null;
const root = document.documentElement.style;
const LEADS: Record<Phase, string> = {
  morning: 'We’re open. Flat whites, cortados and warm cardamom buns.',
  midday: 'We’re open. Iced lattes, espresso tonics and cheddar toasties.',
  afternoon: 'We’re open. Cappuccinos, mochas and burnt honey cake.',
  night: 'We’re open late. Hot chocolate, golden milk and olive oil cake.',
};

function setTime(t: number, jump = false) {
  time = snapTime(t);
  $('spoken').textContent = speakTime(time);
  $('digital').textContent = digital(time);
  const input = $<HTMLInputElement>('hour');
  input.value = String(time); input.setAttribute('aria-valuetext', speakTime(time));
  const m = moodAt(time);
  root.setProperty('--ink', inkFor(m));
  if (!world) { root.setProperty('--top', css(m.top)); root.setProperty('--bottom', css(m.bottom)); }
  jump ? world?.jumpTo(time) : world?.setTime(time);
  const next = phaseAt(time);
  $('status').textContent = isOpen(time) ? LEADS[next] : time < 12 ? 'We open at seven. The ovens are already on.' : 'We’re closed until seven. The cat is in charge.';
  if (next !== phase) { phase = next; drawMenu(); }
}
$('hour').addEventListener('input', (e) => setTime(+(e.target as HTMLInputElement).value));

/* Menu */
for (const p of KEYS) {
  const b = el('button', p === 'afternoon' ? 'Afternoon' : MENU[p].title, { type: 'button' });
  b.dataset.phase = p; b.onclick = () => setTime(PHASES[p]);
  $('phases').append(b);
}
function drawMenu() {
  const m = MENU[phase!];
  $('see-menu').textContent = `See the ${m.title.toLowerCase()} menu`;
  $('menu-title').textContent = m.title; $('menu-until').textContent = m.until;
  document.querySelectorAll<HTMLElement>('#phases button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.phase === phase)));
  $('items').replaceChildren(...m.items.map((i, n) => {
    // One sheet of sixteen pictures: a row for each menu, a column for each item
    const pic = el('i', '', { className: 'pic' }); pic.style.backgroundPosition = `${(n * 100) / 3}% ${(KEYS.indexOf(phase!) * 100) / 3}%`;
    const li = el('li'), text = el('div'), head = el('b', i.name);
    head.append(el('span', money(itemPrice(i)))); text.append(head, el('p', i.note));
    const b = el('button', 'recipe' in i ? 'Make it' : 'Add', { type: 'button' });
    b.setAttribute('aria-label', 'recipe' in i ? `Make a ${i.name}` : `Add ${i.name} to the order`);
    b.onclick = () => { if ('recipe' in i) { setRecipe(i.recipe, true); $('make').scrollIntoView(); } else add(i.name, i.price); };
    li.append(pic, text, b);
    return li;
  }));
}

/* Build a drink */
let recipe: Recipe = { pours: [], ice: false };
const MAKER: Pour[] = ['espresso', 'milk', 'foam', 'water', 'chocolate', 'turmeric', 'orange', 'tonic'];
const rows = MAKER.map((p) => {
  const row = el('div', '', { className: 'pour' }), dot = el('i'), out = el('output');
  dot.style.background = POURS[p].color;
  const less = el('button', '−', { type: 'button' }), more = el('button', '+', { type: 'button' });
  less.setAttribute('aria-label', `Less ${POURS[p].label.toLowerCase()}`); more.setAttribute('aria-label', `More ${POURS[p].label.toLowerCase()}`);
  less.onclick = () => setRecipe(adjust(recipe, p, -1)); more.onclick = () => setRecipe(adjust(recipe, p, 1));
  row.append(dot, el('span', POURS[p].label === 'Orange juice' ? 'Orange' : POURS[p].label), less, out, more);
  $('pours').append(row);
  return { p, less, more, out };
});
function setRecipe(r: Recipe, fresh = false) {
  recipe = r;
  world?.showDrink(r, fresh);
  $('drink-name').textContent = nameDrink(r);
  $('room').textContent = room(r) > 0 ? `Room for ${room(r)} ml more` : 'Full to the brim';
  for (const x of rows) { const ml = amount(r, x.p); x.out.textContent = ml ? `${ml} ml` : 'none'; x.less.disabled = !ml; x.more.disabled = room(r) < POURS[x.p].step; }
  $('ice').setAttribute('aria-pressed', String(r.ice)); $<HTMLButtonElement>('ice').disabled = toggleIce(r) === r;
  const b = $<HTMLButtonElement>('add-drink'); b.disabled = !volume(r); b.textContent = volume(r) ? `Add to order, ${money(priceOf(r))}` : 'Pour something first';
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
  $('order-count').textContent = String(count(order));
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
  if (!order.length && !$('placed').textContent) $('lines').append(el('li', 'Nothing here yet. Pick something from the menu, or make your own drink.', { className: 'none' }));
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
$('place').onclick = () => {
  $('placed').textContent = `That would be ready at ${$<HTMLSelectElement>('pickup').value}. Half Past is a concept, so nothing was sent or charged.`;
  order = []; drawOrder();
};

/* Things to touch at the bar */
const spots: [Spot, string, string][] = [['machine', 'Pull a shot', 'Pull a shot'], ['deck', 'Play the record', 'Stop the record'], ['cat', 'Pet the cat', 'Pet the cat'], ['lamps', 'Lamps on', 'Lamps off']];
const spotButtons = spots.map(([id, off, on]) => {
  const b = el('button', off, { type: 'button' });
  b.onclick = () => {
    const state = world!.act(id);
    b.textContent = state ? on : off;
    if (id === 'deck') sound.setMusic(state); else if (id === 'machine') sound.steam(); else if (id === 'cat') sound.purr(); else sound.click();
  };
  $('spots').append(b);
  return { id, b };
});
spotButtons[3].b.textContent = 'Lamps';

/* Roof */
const JUGS: [string, string | null][] = [['Oat milk', '#fff6e4'], ['Matcha', '#8fbf4d'], ['Beetroot', '#e84a7f'], ['Turmeric', '#ffb21f'], ['Spoon', null]];
let jug: string | null = JUGS[0][1];
JUGS.forEach(([name, color], i) => {
  const b = el('button', '', { type: 'button' }), dot = el('i'); dot.style.background = color ?? 'linear-gradient(135deg,#fff,#8d979c)';
  b.append(dot, name); b.setAttribute('aria-pressed', String(!i));
  b.onclick = () => { jug = color; $('jugs').childNodes.forEach((n) => (n as HTMLElement).setAttribute('aria-pressed', String(n === b))); };
  $('jugs').append(b);
});
([['Heart', 'heart'], ['Fern', 'fern'], ['Clear', 'plain']] as const).forEach(([label, kind]) => $('arts').append(el('button', label, { type: 'button', onclick: () => world?.latte.art(kind) })));

const pad = $('pad');
let last: { x: number; y: number } | null = null;
const spot = (e: PointerEvent) => { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height }; };
const pourLine = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.012)));
  for (let i = 1; i <= n; i++) world!.latte.pour(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, (b.x - a.x) / n * 2, (b.y - a.y) / n * 2, jug);
};
pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); last = spot(e); pourLine(last, last); world!.jugAt(last.x, last.y, jug, true); };
pad.onpointermove = (e) => { const s = spot(e); if (last) { pourLine(last, s); last = s; } world!.jugAt(s.x, s.y, jug, !!last); };
pad.onpointerup = pad.onpointercancel = (e) => { last = null; if (e.pointerType === 'mouse') { const s = spot(e); world!.jugAt(s.x, s.y, jug, false); } else world!.hideJug(); };
pad.onpointerleave = () => { if (!last) world!.hideJug(); };

/* Opening hours */
$('hours').append(...KEYS.map((p) => {
  const b = el('button', '', { type: 'button' });
  b.append(el('b', MENU[p].title), el('span', { morning: '7 to 11 am', midday: '11 am to 3 pm', afternoon: '3 to 7 pm', night: '7 to 11 pm' }[p]));
  b.setAttribute('aria-label', `${MENU[p].title} menu`);
  b.onclick = () => { setTime(PHASES[p]); $('menu').scrollIntoView(); };
  return b;
}));

/* Scroll drives the camera */
const sections = ['top', 'menu', 'make', 'roof'].map($);
function progress() {
  const h = innerHeight, y = scrollY;
  const hold = sections.map((s) => { const r = s.getBoundingClientRect(); return [r.top + y, Math.max(r.top + y, r.bottom + y - h)]; });
  let p = 0;
  for (let i = 0; i < hold.length - 1; i++) { const a = hold[i][1], b = hold[i + 1][0]; p += Math.min(1, Math.max(0, (y - a) / Math.max(1, b - a))); }
  world?.setProgress(p);
  if (world) world.covered = $('visit').getBoundingClientRect().top <= 0;
}
addEventListener('scroll', progress, { passive: true }); addEventListener('resize', progress);

if (world) {
  const w = world;
  let tick = 0, lastTop = '';
  w.onMood((m) => {
    const top = css(m.top); if (top !== lastTop) { lastTop = top; root.setProperty('--top', top); root.setProperty('--bottom', css(m.bottom)); }
    const inside = Math.abs(w.view - 1) < 0.12, up = w.view > 2.97;
    document.body.classList.toggle('in', w.view > 0.25);
    if ($('spots').hidden === inside) $('spots').hidden = !inside;
    if (inside) {
      // Keep the buttons clear of the menu, which sits beside the bar or, on phones, below it
      const board = document.querySelector('.board')!.getBoundingClientRect(), beside = board.left > innerWidth * 0.3;
      const right = beside ? board.left : innerWidth, bottom = beside ? innerHeight : board.top;
      for (const s of spotButtons) {
        const c = w.project(s.id), half = s.b.offsetWidth / 2 + 8;
        s.b.style.transform = `translate(${Math.min(right - half, Math.max(half, c.x))}px, ${Math.min(bottom - 30, Math.max(92, c.y))}px) translate(-50%, -50%)`;
      }
    }
    if (pad.hidden === up) { pad.hidden = !up; if (!up) w.hideJug(); }
    if (up && !(tick++ % 10)) { const c = w.roofCircle(); pad.style.left = `${c.x}px`; pad.style.top = `${c.y}px`; pad.style.width = pad.style.height = `${c.r * 2}px`; }
  });

  // Drag the sun for the hour, drag anything else to turn the café
  const canvas = $('scene'), top = $('top');
  let grab: 'sun' | 'turn' | null = null, px = 0, pt = 0;
  for (const target of [canvas, top]) target.style.touchAction = 'pan-y';
  addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a,button,input,select,.panel,dialog,.visit,#pad') || w.view > 0.3) return;
    grab = w.hitsSun(e.clientX, e.clientY) ? 'sun' : 'turn'; px = e.clientX; pt = e.timeStamp;
    document.body.style.userSelect = 'none'; document.body.style.cursor = 'grabbing';
  });
  addEventListener('touchmove', (e) => { if (grab === 'sun') e.preventDefault(); }, { passive: false });
  addEventListener('pointermove', (e) => {
    if (grab === 'sun') setTime(w.sunTime(e.clientX, e.clientY));
    else if (grab === 'turn') { w.spinBy((e.clientX - px) * 0.008, (e.timeStamp - pt) / 1000); px = e.clientX; pt = e.timeStamp; }
    else document.body.style.cursor = w.view < 0.3 && !(e.target as HTMLElement).closest('a,button,input') ? 'grab' : '';
  });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { grab = null; document.body.style.userSelect = document.body.style.cursor = ''; });
  void document.fonts.load("900 100px 'Anybody Variable'").then(w.redrawSign);
}

root.setProperty('--ink', INK_DARK);
setTime(time, true);
const first = MENU[phaseAt(time)].items[0];
if ('recipe' in first) setRecipe(first.recipe, true);
drawOrder(); progress();
world?.start();
