// The variant registry. Adding a rule set means adding an entry here (and nothing outside
// variants/). King of the Hill is the proof: it is switched on by a feature flag only.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Variant, VariantRegistry } from '../domain/ports';
import { chessopsVariant } from './chessopsVariant';

export const standard: Variant = chessopsVariant({
  key: 'standard',
  rules: 'chess',
  name: 'Standard chess',
  description: 'The normal rules. Checkmate the king to win.',
  stockfish: true,
});

export const kingOfTheHill: Variant = chessopsVariant({
  key: 'kingOfTheHill',
  rules: 'kingofthehill',
  name: 'King of the Hill',
  description: 'Normal rules, plus: walk your king to one of the four center squares to win.',
  stockfish: false,
  winWords: 'King reached the center',
});

export interface VariantFlags {
  readonly kingOfTheHill: boolean;
}

export function createVariantRegistry(flags: VariantFlags): VariantRegistry {
  const all: { variant: Variant; enabled: boolean }[] = [
    { variant: standard, enabled: true },
    { variant: kingOfTheHill, enabled: flags.kingOfTheHill },
  ];
  return {
    standard,
    // Saved games keep working even if their variant is later switched off.
    get: (key) => all.find((v) => v.variant.key === key)?.variant,
    list: () => all.filter((v) => v.enabled).map((v) => v.variant),
  };
}
