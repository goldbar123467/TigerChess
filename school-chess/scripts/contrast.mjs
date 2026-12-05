// Checks the color pairs the design uses against WCAG 2.x contrast minimums.
// Reads the tokens from src/ui/theme/app.css (:root), so a token change is checked too.
// Run: npm run contrast    (exits 1 if any pair is below its minimum)
// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/theme/app.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
const tokens = Object.fromEntries([...root.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));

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
const PAIRS = [
  ['ink', 'paper', 4.5, 'body text'],
  ['ink', 'panel', 4.5, 'text in panels and table heads'],
  ['ink-muted', 'paper', 4.5, 'secondary text'],
  ['ink-muted', 'panel', 4.5, 'secondary text in panels'],
  ['blue', 'paper', 4.5, 'links, selected tab'],
  ['ink', 'blue-tint', 4.5, 'text on selected rows and tags'],
  ['ink', 'orange', 4.5, 'navy text on the orange primary button'],
  ['orange-ink', 'paper', 4.5, 'orange text on paper'],
  ['success', 'paper', 4.5, 'won / finished text'],
  ['danger', 'paper', 4.5, 'errors, low time'],
  ['#ffffff', 'danger', 4.5, 'white text on the danger button'],
  ['paper', 'ink', 4.5, 'header and caption text on navy'],
  ['rule-strong', 'paper', 3, 'control borders (non-text)'],
  ['ink', 'paper', 3, 'focus ring on light surfaces'],
  ['orange', 'ink', 3, 'focus ring and active-tab bar on the navy header'],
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
