// Our game reducer: how games end, the captions kids read, clocks, takeback, abort, draws.
// The move generator itself (chessops) is not under test; these positions only drive our rules.
// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { formatClock, isLowTime, press, remaining } from '../src/domain/game/clock';
import { caption } from '../src/domain/game/describe';
import { abort, answerDraw, applyMove, canAbort, checkFlag, createGame, offerDraw, resign, takeback } from '../src/domain/game/game';
import type { Game, PlayerRef, TimeControl } from '../src/domain/game/types';
import type { Variant } from '../src/domain/ports';
import { createVariantRegistry } from '../src/variants/registry';

const registry = createVariantRegistry({ kingOfTheHill: true });
const standard = registry.standard;
const koth = registry.get('kingOfTheHill') as Variant;

const ava: PlayerRef = { kind: 'guest', profileId: 'ava', name: 'Ava', icon: 'cat' };
const ben: PlayerRef = { kind: 'guest', profileId: 'ben', name: 'Ben', icon: 'rocket' };

function newGame(opts: { fen?: string; variant?: Variant; tc?: TimeControl } = {}): Game {
  return createGame({
    id: 'g1',
    variant: opts.variant ?? standard,
    mode: 'local',
    white: ava,
    black: ben,
    timeControl: opts.tc ?? null,
    now: 0,
    ...(opts.fen ? { fen: opts.fen } : {}),
  });
}

function play(g: Game, moves: readonly string[], variant: Variant = standard, start = 1000, step = 1000): Game {
  let cur = g;
  moves.forEach((uci, i) => {
    const r = applyMove(cur, variant, uci, start + i * step);
    if (!r.ok) throw new Error(`${uci}: ${r.error}`);
    cur = r.value;
  });
  return cur;
}

interface Ending {
  name: string;
  fen?: string;
  variant?: Variant;
  moves: string[];
  termination: string;
  result: string;
  text: string;
}

const ENDINGS: Ending[] = [
  {
    name: "scholar's mate",
    moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'],
    termination: 'checkmate',
    result: '1-0',
    text: 'Checkmate. White wins.',
  },
  {
    name: 'stalemate',
    fen: 'k7/8/1Q6/8/8/8/8/K7 w - - 0 1',
    moves: ['b6c7'],
    termination: 'stalemate',
    result: '1/2-1/2',
    text: "Stalemate. It's a draw.",
  },
  {
    name: 'king takes the last piece: not enough to mate',
    fen: 'k7/8/8/8/8/8/8/Kr6 w - - 0 1',
    moves: ['a1b1'],
    termination: 'insufficient-material',
    result: '1/2-1/2',
    text: "Not enough pieces to checkmate. It's a draw.",
  },
  {
    name: 'fifty moves without a capture or pawn move',
    fen: 'k7/8/8/8/8/8/8/KR6 w - - 99 80',
    moves: ['b1b2'],
    termination: 'fifty-move-rule',
    result: '1/2-1/2',
    text: "Fifty moves without a capture or pawn move. It's a draw.",
  },
  {
    name: 'the same position three times',
    moves: ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'],
    termination: 'threefold-repetition',
    result: '1/2-1/2',
    text: "Same position three times. It's a draw.",
  },
  {
    name: 'King of the Hill: the king reaches the center',
    fen: '7k/8/8/8/8/4K3/8/8 w - - 0 1',
    variant: koth,
    moves: ['e3e4'],
    termination: 'variant-win',
    result: '1-0',
    text: 'King reached the center. White wins.',
  },
];

describe('how games end', () => {
  it.each(ENDINGS)('$name', (c) => {
    const variant = c.variant ?? standard;
    const g = play(newGame({ ...(c.fen ? { fen: c.fen } : {}), variant }), c.moves, variant);
    expect(g.status).toBe('over');
    expect(g.termination).toBe(c.termination);
    expect(g.result).toBe(c.result);
    expect(caption(g, false).text).toBe(c.text);
    expect(applyMove(g, variant, 'a2a3', 99_999)).toEqual({ ok: false, error: 'game-over' });
  });

  it('a king in the center is just a move in standard chess', () => {
    const g = play(newGame({ fen: '7k/8/8/8/8/4K3/8/R7 w - - 0 1' }), ['e3e4']);
    expect(g.status).toBe('playing');
  });
});

describe('moves', () => {
  it.each([
    { name: 'castling written king-two-squares', fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', uci: 'e1g1', san: 'O-O' },
    { name: 'castling written king-takes-rook', fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', uci: 'e1h1', san: 'O-O' },
    { name: 'long castling', fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', uci: 'e1c1', san: 'O-O-O' },
    { name: 'promotion with check', fen: '8/P7/8/8/8/8/8/k6K w - - 0 1', uci: 'a7a8q', san: 'a8=Q+' },
    { name: 'en passant', fen: 'k7/8/8/3pP3/8/8/8/K7 w - d6 0 2', uci: 'e5d6', san: 'exd6' },
  ])('$name → $san', ({ fen, uci, san }) => {
    const g = play(newGame({ fen }), [uci]);
    expect(g.moves[0]?.san).toBe(san);
  });

  it('refuses an illegal move and leaves the game unchanged', () => {
    const g = newGame();
    expect(applyMove(g, standard, 'e2e5', 1)).toEqual({ ok: false, error: 'illegal' });
  });

  it('records captures for the captured-pieces row', () => {
    const g = play(newGame({ fen: 'k7/8/8/3pP3/8/8/8/K7 w - d6 0 2' }), ['e5d6']);
    expect(g.moves[0]?.captured).toBe('pawn');
  });

  it('captions check', () => {
    const g = play(newGame(), ['e2e4', 'f7f6', 'd1h5']);
    expect(caption(g, true)).toEqual({ text: 'Black is in check', tone: 'check' });
  });
});

describe('resign, abort, draw offers, takeback', () => {
  it('abort only in the first two moves', () => {
    const g0 = newGame();
    expect(canAbort(g0)).toBe(true);
    expect(abort(play(g0, ['e2e4']), 5).termination).toBe('aborted');
    const g2 = play(g0, ['e2e4', 'e7e5']);
    expect(canAbort(g2)).toBe(false);
    expect(abort(g2, 5)).toBe(g2);
  });

  it('resign gives the win to the other side', () => {
    const g = resign(play(newGame(), ['e2e4']), 'black', 5);
    expect(g.result).toBe('1-0');
    expect(caption(g, false).text).toBe('Black resigned. White wins.');
  });

  it('a draw offer can be declined, then accepted later', () => {
    let g = offerDraw(play(newGame(), ['e2e4', 'e7e5']), 'white');
    expect(g.drawOfferBy).toBe('white');
    g = answerDraw(g, false, 5);
    expect(g.drawOfferBy).toBeUndefined();
    expect(g.status).toBe('playing');
    g = answerDraw(offerDraw(g, 'black'), true, 6);
    expect(g.termination).toBe('draw-agreed');
    expect(g.result).toBe('1/2-1/2');
  });

  it('a move cancels a pending draw offer', () => {
    const g = play(offerDraw(play(newGame(), ['e2e4']), 'black'), ['e7e5']);
    expect(g.drawOfferBy).toBeUndefined();
  });

  it('takeback restores the position and the clocks', () => {
    const tc = { initialMs: 60_000, incrementMs: 2_000 };
    const g = play(newGame({ tc }), ['e2e4', 'e7e5', 'g1f3'], standard, 0, 5_000);
    const back = takeback(g, 2, 20_000);
    expect(back.moves.map((m) => m.uci)).toEqual(['e2e4']);
    expect(back.takebacks).toBe(1);
    expect(back.clock?.running).toBe('black');
    expect(back.clock?.whiteMs).toBe(g.moves[0]?.clockMs);
    expect(back.clock?.blackMs).toBe(60_000);
  });
});

describe('clocks', () => {
  const tc = { initialMs: 60_000, incrementMs: 2_000 };

  it("White's first move starts the clock without charging time", () => {
    const g = play(newGame({ tc }), ['e2e4'], standard, 30_000);
    expect(g.clock?.whiteMs).toBe(60_000);
    expect(g.clock?.running).toBe('black');
  });

  it('the mover pays the time used and gains the increment', () => {
    const c0 = press(newGame({ tc }).clock!, 'white', 0);
    const c1 = press(c0, 'black', 10_000);
    expect(c1.blackMs).toBe(60_000 - 10_000 + 2_000);
    expect(remaining(c1, 'white', 15_000)).toBe(55_000);
  });

  it.each([
    { name: 'flag with mating material left: a loss', fen: 'k7/8/8/8/8/8/8/KQ6 b - - 0 1', termination: 'timeout', result: '1-0' },
    { name: 'flag against a bare king: a draw', fen: 'k7/8/8/8/8/8/8/KQ6 w - - 0 1', termination: 'timeout-draw', result: '1/2-1/2' },
  ])('$name', ({ fen, termination, result }) => {
    const g = newGame({ fen, tc });
    const started = { ...g, clock: { ...g.clock!, running: fen.includes(' b ') ? ('black' as const) : ('white' as const), since: 0 } };
    const ended = checkFlag(started, standard, 61_000);
    expect(ended.termination).toBe(termination);
    expect(ended.result).toBe(result);
  });

  it.each([
    [0, '0:00.0'],
    [9_340, '0:09.3'],
    [10_000, '0:10'],
    [65_200, '1:06'],
    [3_720_000, '1:02:00'],
  ])('formats %i ms as %s', (ms, text) => {
    expect(formatClock(ms)).toBe(text);
  });

  it('low time is 20 seconds, or a quarter of a short clock', () => {
    const long = createGame({ id: 'x', variant: standard, mode: 'local', white: ava, black: ben, timeControl: { initialMs: 300_000, incrementMs: 0 }, now: 0 }).clock!;
    const short = createGame({ id: 'y', variant: standard, mode: 'local', white: ava, black: ben, timeControl: { initialMs: 60_000, incrementMs: 0 }, now: 0 }).clock!;
    expect(isLowTime({ ...long, whiteMs: 20_000 }, 'white', 0)).toBe(true);
    expect(isLowTime({ ...long, whiteMs: 21_000 }, 'white', 0)).toBe(false);
    expect(isLowTime({ ...short, whiteMs: 15_000 }, 'white', 0)).toBe(true);
    expect(isLowTime({ ...short, whiteMs: 16_000 }, 'white', 0)).toBe(false);
  });
});
