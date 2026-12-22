/** A pin's rectangle on screen, in pixels: x, y is the top-left corner. */
export type Box = { id: string; x: number; y: number; w: number; h: number };

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Pins that cover each other, directly or through a neighbour, end up in one group. Input order is kept. */
export function groupPins<T extends Box>(pins: T[]): T[][] {
  const root = pins.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < pins.length; i++) {
    for (let j = 0; j < i; j++) {
      if (!overlap(pins[i], pins[j])) continue;
      const [a, b] = [find(i), find(j)];
      root[Math.max(a, b)] = Math.min(a, b);
    }
  }
  const groups = new Map<number, T[]>();
  pins.forEach((p, i) => {
    const r = find(i);
    groups.set(r, [...(groups.get(r) ?? []), p]);
  });
  return [...groups.values()];
}
