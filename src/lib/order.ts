export type Line = { name: string; price: number; qty: number };

export function addLine(order: Line[], name: string, price: number): Line[] {
  const hit = order.some((l) => l.name === name && l.price === price);
  return hit
    ? order.map((l) => (l.name === name && l.price === price ? { ...l, qty: l.qty + 1 } : l))
    : [...order, { name, price, qty: 1 }];
}
export const changeQty = (order: Line[], i: number, by: number) =>
  order.map((l, j) => (j === i ? { ...l, qty: l.qty + by } : l)).filter((l) => l.qty > 0);
export const total = (order: Line[]) => Math.round(order.reduce((n, l) => n + l.price * l.qty, 0) * 100) / 100;
export const count = (order: Line[]) => order.reduce((n, l) => n + l.qty, 0);

const KEY = 'half-past-order';
export function loadOrder(): Line[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((l) => typeof l?.name === 'string' && l.price >= 0 && l.qty > 0) : [];
  } catch { return []; }
}
export function saveOrder(order: Line[]) {
  try { localStorage.setItem(KEY, JSON.stringify(order)); } catch { /* private window: the order lasts for this visit */ }
}
