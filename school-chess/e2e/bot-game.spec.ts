// Flow 1: a guest plays the simplest computer level all the way to checkmate, using the
// mouse for the first move and the "Type a move" box after that, then opens the review.
// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { chooseMove, watchConsole } from './helpers';

test('a game against Wanderer ends in checkmate', async ({ page }) => {
  const problems = watchConsole(page);
  // ?seed makes the simple bots repeatable.
  await page.goto('./?seed=7#/play/computer');

  await page.getByRole('button', { name: /Who's playing\?/ }).last().click();
  await page.getByRole('dialog').getByRole('button', { name: /Ava/ }).click();
  await page.getByRole('radio', { name: /^Wanderer/ }).click();
  await page.getByRole('radio', { name: /^White/ }).click();
  await page.getByRole('button', { name: /^Play against Wanderer/ }).click();
  await expect(page).toHaveURL(/#\/game\//);

  const board = page.locator('.game-board .diagram');
  const caption = page.locator('.caption');
  await expect(caption).toContainText('White to move');

  // Move 1 by clicking the squares on the board.
  const box = await page.locator('.game-board cg-board').boundingBox();
  if (!box) throw new Error('no board');
  const square = (file: number, rank: number) => ({ x: box.x + (box.width / 8) * (file + 0.5), y: box.y + (box.height / 8) * (8 - rank + 0.5) });
  await page.mouse.click(square(4, 2).x, square(4, 2).y);
  await page.mouse.click(square(4, 4).x, square(4, 4).y);
  await expect(page.locator('.moves')).toContainText('e4');

  for (let move = 0; move < 120; move++) {
    // Wait for the computer: either it is White's turn again, or the game is over.
    await page.waitForFunction(() => {
      const fen = document.querySelector('.game-board .diagram')?.getAttribute('data-fen') ?? '';
      return document.querySelector('.caption.over') !== null || fen.split(' ')[1] === 'w';
    });
    if (await page.locator('.caption.over').count()) break;
    const fen = (await board.getAttribute('data-fen')) ?? '';
    const san = chooseMove(fen);
    await page.getByRole('textbox', { name: 'Type a move' }).fill(san);
    await page.getByRole('textbox', { name: 'Type a move' }).press('Enter');
    await expect(page.locator('#type-move-msg.error-text')).toHaveCount(0);
    await page.waitForFunction((before) => document.querySelector('.game-board .diagram')?.getAttribute('data-fen') !== before, fen);
  }

  await expect(caption).toHaveText(/Checkmate\. White wins\./);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('White wins.');
  await expect(dialog).toContainText('Checkmate');
  await dialog.getByRole('link', { name: 'Review game' }).click();
  await expect(page).toHaveURL(/#\/review\//);
  await expect(page.locator('.lpv__moves')).toContainText('#');

  expect(problems).toEqual([]);
});
