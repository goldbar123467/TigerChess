// Preset player icons (Lucide, one stroke weight). Nothing is ever loaded from the web.
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  Anchor,
  Bird,
  Bot,
  Bug,
  Cat,
  Dog,
  Fish,
  Flower2,
  Leaf,
  type LucideIcon,
  Moon,
  Rabbit,
  Rocket,
  Snail,
  Squirrel,
  Star,
  Sun,
  Turtle,
} from 'lucide-react';
import type { PlayerRef } from '../../domain/game/types';
import type { PlayerIcon } from '../../domain/players';

export const ICONS: Record<PlayerIcon, LucideIcon> = {
  cat: Cat,
  dog: Dog,
  bird: Bird,
  fish: Fish,
  rabbit: Rabbit,
  turtle: Turtle,
  squirrel: Squirrel,
  snail: Snail,
  bug: Bug,
  rocket: Rocket,
  star: Star,
  sun: Sun,
  moon: Moon,
  flower: Flower2,
  leaf: Leaf,
  anchor: Anchor,
};

export const ICON_LABELS: Record<PlayerIcon, string> = {
  cat: 'Cat',
  dog: 'Dog',
  bird: 'Bird',
  fish: 'Fish',
  rabbit: 'Rabbit',
  turtle: 'Turtle',
  squirrel: 'Squirrel',
  snail: 'Snail',
  bug: 'Ladybug',
  rocket: 'Rocket',
  star: 'Star',
  sun: 'Sun',
  moon: 'Moon',
  flower: 'Flower',
  leaf: 'Leaf',
  anchor: 'Anchor',
};

export function Avatar({ icon, size, bot }: { icon?: PlayerIcon; size?: 'sm' | 'lg'; bot?: boolean }) {
  const Icon = bot ? Bot : ICONS[icon ?? 'star'];
  return (
    <span className={`avatar${size ? ` ${size}` : ''}${bot ? ' bot' : ''}`} aria-hidden="true">
      <Icon strokeWidth={2} />
    </span>
  );
}

export function RefAvatar({ player, size }: { player: PlayerRef; size?: 'sm' | 'lg' }) {
  return player.kind === 'bot' ? <Avatar bot {...(size ? { size } : {})} /> : <Avatar icon={player.icon} {...(size ? { size } : {})} />;
}

export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 4 4" aria-hidden="true" shapeRendering="crispEdges">
      <rect width="4" height="4" fill="#fff" />
      <rect width="2" height="2" fill="#F28C28" />
      <rect x="2" y="2" width="2" height="2" fill="#F28C28" />
      <rect width="4" height="4" fill="none" stroke="#fff" strokeWidth="0.5" />
    </svg>
  );
}
