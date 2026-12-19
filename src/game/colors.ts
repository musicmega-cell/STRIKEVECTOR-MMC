import type { FighterColorId, FighterColorOption } from './types';

export const FIGHTER_COLORS: FighterColorOption[] = [
  {
    id: 'cyan',
    name: 'Neon Blue',
    hex: '#38bdf8',
    primaryHex: 0xf8fafc,
    neonHex: 0x38bdf8,
    softHex: 0x7dd3fc,
  },
  {
    id: 'red',
    name: 'Neon Red',
    hex: '#f43f5e',
    primaryHex: 0xf8fafc,
    neonHex: 0xf43f5e,
    softHex: 0xfda4af,
  },
  {
    id: 'green',
    name: 'Neon Green',
    hex: '#10b981',
    primaryHex: 0xf8fafc,
    neonHex: 0x10b981,
    softHex: 0x6ee7b7,
  },
  {
    id: 'yellow',
    name: 'Neon Yellow',
    hex: '#facc15',
    primaryHex: 0xf8fafc,
    neonHex: 0xfacc15,
    softHex: 0xfef08a,
  },
  {
    id: 'violet',
    name: 'Neon Violet',
    hex: '#a855f7',
    primaryHex: 0xf8fafc,
    neonHex: 0xa855f7,
    softHex: 0xd8b4fe,
  },
  {
    id: 'orange',
    name: 'Neon Orange',
    hex: '#f97316',
    primaryHex: 0xf8fafc,
    neonHex: 0xf97316,
    softHex: 0xfdba74,
  },
];

export function getFighterColor(id: FighterColorId): FighterColorOption {
  return FIGHTER_COLORS.find((c) => c.id === id) ?? FIGHTER_COLORS[0];
}
