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
import logoLarge from '../assets/imsa-west-logo.webp';
import logoSmall from '../assets/imsa-west-logo-sm.webp';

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

/** The school's logo. Decorative wherever the school's name is written next to it. */
export function BrandMark({ size = 'sm', label }: { size?: 'sm' | 'lg'; label?: string }) {
  const src = size === 'lg' ? logoLarge : logoSmall;
  return <img className={`brand-mark${size === 'lg' ? ' lg' : ''}`} src={src} alt={label ?? ''} width={size === 'lg' ? 96 : 36} height={size === 'lg' ? 96 : 36} decoding="async" />;
}
