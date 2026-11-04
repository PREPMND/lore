// Deterministic SVG helpers shared by scenery and the journey map.

export const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export function ridge(seed: number, base: number, amp: number, w = 1200, h = 400, steps = 18, jag = 0.5) {
  const r = rng(seed); let d = `M0 ${h} L0 ${base}`;
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * w, peak = i % 2 ? amp * (0.55 + r() * 0.45) : amp * r() * jag;
    d += ` L${x.toFixed(0)} ${(base - peak).toFixed(0)}`;
  }
  return d + ` L${w} ${h} Z`;
}
export function smooth(pts: number[][]) {
  const mid = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  const n = pts.length;
  return `M${mid(pts[n - 1], pts[0])} ` + pts.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % n])}`).join(' ') + 'Z';
}
export function contours(seed: number, cx: number, cy: number, rings: number, rx = 60, ry = 36) {
  const r = rng(seed), out: string[] = [];
  for (let k = 1; k <= rings; k++) {
    const pts = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2, j = 0.82 + r() * 0.3;
      return [cx + Math.cos(a) * rx * k * j, cy + Math.sin(a) * ry * k * j];
    });
    out.push(smooth(pts));
  }
  return out;
}
