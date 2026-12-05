// Device settings. Saved per browser.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Versioned } from './shared';

export const BOARD_THEMES = [
  { id: 'school', label: 'School blue' },
  { id: 'classic', label: 'Classic brown' },
] as const;
export type BoardTheme = (typeof BOARD_THEMES)[number]['id'];

export const PIECE_SETS = [
  { id: 'cburnett', label: 'Classic' },
  { id: 'merida', label: 'Merida' },
  { id: 'chessnut', label: 'Chessnut' },
] as const;
export type PieceSet = (typeof PIECE_SETS)[number]['id'];

export const SETTINGS_SCHEMA_VERSION = 1;

export interface Settings extends Versioned {
  readonly schemaVersion: typeof SETTINGS_SCHEMA_VERSION;
  readonly id: 'device';
  readonly boardTheme: BoardTheme;
  readonly pieceSet: PieceSet;
  readonly sound: boolean;
  /** Pass-and-play: turn the board so the player to move is at the bottom. */
  readonly autoFlip: boolean;
  /** Show legal-move dots. */
  readonly showDests: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  id: 'device',
  boardTheme: 'school',
  pieceSet: 'cburnett',
  sound: false,
  autoFlip: false,
  showDests: true,
};
