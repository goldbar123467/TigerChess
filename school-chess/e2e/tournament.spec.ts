// Flow 2: a teacher runs a 5-player double-elimination tournament to a champion, entering
// results by hand: one draw (so the match is replayed), one undo, then wins to the end.
// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { watchConsole } from './helpers';

const PLAYERS = ['Ava', 'Ben', 'Chloe', 'Diego', 'Ella'];

test('a 5-player double elimination runs to a champion', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('./#/tournaments/new');

  // Step 1: name and players.
  await page.getByLabel('Tournament name').fill('E2E Cup');
  for (const name of PLAYERS) await page.locator('label.pick', { hasText: name }).locator('input').check();
  await expect(page.getByText('5 picked')).toBeVisible();
  await page.getByRole('button', { name: /^Next: Seeding/ }).click();

  // Step 2: seeding by rating (the default).
  await expect(page.getByRole('radio', { name: /^By rating/ })).toBeChecked();
  await page.getByRole('button', { name: /^Next: Match rules/ }).click();

  // Step 3: one game per match, replay then armageddon, grand-final reset (the defaults).
  await page.getByRole('button', { name: /^Next: Check & create/ }).click();

  // Step 4: three byes in a bracket of 8.
  await expect(page.getByText('5 in a bracket of 8')).toBeVisible();
  await expect(page.getByText(/skip round 1/)).toBeVisible();
  await page.getByRole('button', { name: 'Create tournament' }).click();
  await expect(page).toHaveURL(/#\/tournaments\/t/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('E2E Cup');

  const ready = page.getByRole('region', { name: 'Ready to play' }).or(page.locator('section', { has: page.getByRole('heading', { name: 'Ready to play' }) }));
  const enter = async (pick: 'first' | 'draw') => {
    await ready.getByRole('button', { name: 'Enter result' }).first().click();
    const dialog = page.getByRole('dialog');
    if (pick === 'draw') await dialog.getByRole('radio', { name: 'Draw' }).click();
    else await dialog.getByRole('radio').first().click();
    await dialog.getByRole('button', { name: 'Save result' }).click();
    await expect(dialog).toHaveCount(0);
  };

  // The first match is drawn, so it needs a replay with colors swapped.
  await enter('draw');
  await expect(ready.getByText(/Tie-break game/)).toBeVisible();

  // Enter a win, then undo it from the match card, then enter it again.
  await enter('first');
  const played = page.locator('section', { has: page.getByRole('heading', { name: 'Played' }) });
  await played.getByRole('button', { name: 'Undo' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Undo result' }).click();
  await expect(ready.getByText(/Tie-break game/)).toBeVisible();
  await enter('first');

  for (let i = 0; i < 20; i++) {
    if (await page.locator('.champion').count()) break;
    await enter('first');
  }
  await expect(page.locator('.champion')).toContainText('Champion');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Finished');

  // Results: five placements and the full history.
  await page.getByRole('tab', { name: 'Results' }).click();
  await expect(page.locator('table.placements tbody tr')).toHaveCount(5);
  await expect(page.locator('table.placements tbody tr').first()).toContainText('1st');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  expect((await download).suggestedFilename()).toBe('E2E_Cup.json');

  // The bracket and projector mode draw without errors.
  await page.getByRole('tab', { name: 'Bracket' }).click();
  await expect(page.locator('.brackets-viewer .match').first()).toBeVisible();
  await page.getByRole('link', { name: 'Projector' }).click();
  await expect(page.locator('.projector-head')).toContainText('Champion');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/bracket$/);

  expect(problems).toEqual([]);
});
