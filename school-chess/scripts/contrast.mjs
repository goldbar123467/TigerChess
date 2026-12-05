// Checks the color pairs the design uses against WCAG 2.x contrast minimums.
// Reads the tokens from src/ui/theme/app.css (:root), so a token change is checked too.
// Run: npm run contrast    (exits 1 if any pair is below its minimum)
// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/theme/app.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
const raw = Object.fromEntries([...root.matchAll(/--([a-z-]+):\s*([^;]+);/gi)].map((m) => [m[1], m[2].trim()]));
// Follow var(--x) aliases (e.g. --primary: var(--logo-orange)) down to a hex color.
const resolve = (v, depth = 0) => {
  const m = /^var\(--([a-z-]+)\)$/i.exec(v ?? '');
  return m && depth < 5 ? resolve(raw[m[1]], depth + 1) : v;
};
const tokens = Object.fromEntries(Object.keys(raw).map((k) => [k, resolve(raw[k])]).filter(([, v]) => /^#[0-9a-f]{6}$/i.test(v ?? '')));

const hex = (name) => (name.startsWith('#') ? name : tokens[name]);

function luminance(color) {
  const n = parseInt(color.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum, what it is]
// Glows and glass layers sit under some of these; the checks use the solid token colors,
// and the glows only ever lighten the page by a little (text stays well above its minimum).
const PAIRS = [
  ['foreground', 'background', 4.5, 'body text'],
  ['foreground', 'card', 4.5, 'text on cards and panels'],
  ['foreground', 'card-raised', 4.5, 'text in dialogs and active tabs'],
  ['muted-foreground', 'background', 4.5, 'secondary text'],
  ['muted-foreground', 'card', 4.5, 'secondary text on cards'],
  ['muted-foreground', 'muted', 4.5, 'secondary text on muted fills'],
  ['link', 'background', 4.5, 'links'],
  ['accent', 'background', 4.5, 'eyebrow labels in periwinkle'],
  ['primary-foreground', 'primary', 4.5, 'dark text on the orange primary button'],
  ['primary', 'background', 4.5, 'orange text (projector "Next up")'],
  ['secondary-foreground', 'secondary', 4.5, 'white text on logo-blue selected fills'],
  ['secondary-foreground', 'secondary-bright', 4.5, 'white text on the lighter end of selected fills'],
  ['success', 'card', 4.5, 'won / finished text'],
  ['destructive', 'background', 4.5, 'errors, check'],
  ['#ffffff', 'destructive-solid', 4.5, 'white text on low-time clocks and danger buttons'],
  ['input', 'background', 3, 'control borders (non-text)'],
  ['accent', 'secondary', 3, 'periwinkle edge of a selected control'],
  ['ring', 'background', 3, 'orange focus ring on the page'],
  ['ring', 'card-raised', 3, 'orange focus ring in dialogs'],
  ['#0c1224', '#8399d2', 4.5, 'review-board coordinates on a dark square'],
  ['#0c1224', '#dce4f6', 4.5, 'review-board coordinates on a light square'],
];

let failed = 0;
for (const [fg, bg, min, what] of PAIRS) {
  const a = hex(fg);
  const b = hex(bg);
  if (!a || !b) {
    console.log(`?  ${fg} on ${bg}: token not found`);
    failed++;
    continue;
  }
  const r = ratio(a, b);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(`${ok ? 'ok' : 'FAIL'}  ${r.toFixed(1)}:1 (needs ${min})  ${fg} on ${bg}: ${what}`);
}
process.exit(failed ? 1 : 0);
