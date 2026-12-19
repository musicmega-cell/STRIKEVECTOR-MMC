import ironmousePortrait from '../assets/images/boss_portrait_ironmouse_1797623538473.jpg';
import vaelorPortrait from '../assets/images/boss_portrait_vaelor_1797623540892.jpg';
import trogdorPortrait from '../assets/images/boss_portrait_trogdor_1797623539634.jpg';
import smasherPortrait from '../assets/images/boss_portrait_smasher_1797623539510.jpg';
import sukunaPortrait from '../assets/images/boss_portrait_sukuna_1797623539815.jpg';
import cyberdemonPortrait from '../assets/images/boss_portrait_cyberdemon_1797623540525.jpg';
import { BOSS_CATALOG, type BossCatalogEntry } from './bossCatalog';
import type { GameMode } from './types';

export interface BossPortraitPaintingMeta {
  src: string;
  medium: string;
  editionLabel: string;
  artistNote: string;
}

/**
 * Client-only registry of bespoke generated oil-painting museum portraits.
 * Drop any future generated portrait import into this map keyed by bossId
 * to upgrade that exhibit automatically in the Boss Gallery.
 * (Never import this module from server.ts or Node-only test scripts.)
 */
export const BOSS_PORTRAIT_PAINTINGS: Record<string, BossPortraitPaintingMeta> = {
  ironmouse: {
    src: ironmousePortrait,
    medium: 'Oil on Canvas · Commissioned Plate',
    editionLabel: 'Original Oil Painting',
    artistNote: 'Chiaroscuro cathedral study bathed in candlelight and suspended crystal acoustics.',
  },
  ds_vaelor: {
    src: vaelorPortrait,
    medium: 'Oil on Canvas · Commissioned Plate',
    editionLabel: 'Original Oil Painting',
    artistNote: 'Rembrandtesque study of ash-stained fluted plate within ruined vaulted stone.',
  },
  hr_boss_trogdor: {
    src: trogdorPortrait,
    medium: 'Oil on Canvas · Commissioned Plate',
    editionLabel: 'Original Oil Painting',
    artistNote: 'Heroic tempest study celebrating jagged charcoal scales and incandescent flame.',
  },
  cp_boss_smasher: {
    src: smasherPortrait,
    medium: 'Oil on Canvas · Commissioned Plate',
    editionLabel: 'Original Oil Painting',
    artistNote: 'Low-angle industrial study set against brutalist monoliths and burning embers.',
  },
  jjk_boss_sukuna: {
    src: sukunaPortrait,
    medium: 'Oil on Canvas · Commissioned Plate',
    editionLabel: 'Original Oil Painting',
    artistNote: 'Mythological study in vermilion moonlight over a ruined shrine throne.',
  },
  dm_boss_cyberdemon: {
    src: cyberdemonPortrait,
    medium: 'Oil on Canvas · Commissioned Plate',
    editionLabel: 'Original Oil Painting',
    artistNote: 'Infernal chiaroscuro fusing antique bronze hydraulics with volcanic fire.',
  },
};

const ACCESSION_INDEX = new Map<string, number>();
BOSS_CATALOG.forEach((entry, idx) => {
  ACCESSION_INDEX.set(entry.id, idx + 1);
});

export const COMMISSIONED_PORTRAIT_COUNT = Object.keys(BOSS_PORTRAIT_PAINTINGS).length;

export function getBossPortraitPainting(bossId: string): BossPortraitPaintingMeta | null {
  return BOSS_PORTRAIT_PAINTINGS[bossId] ?? null;
}

export function getBossAccessionNumber(entry: BossCatalogEntry): string {
  if (entry.kind === 'easter_egg') {
    return 'ACC. SEC-01';
  }
  const num = ACCESSION_INDEX.get(entry.id) ?? 0;
  return `ACC. ${String(num).padStart(3, '0')}`;
}

export function getBossGalleryPrimaryMode(entry: BossCatalogEntry): GameMode {
  if (entry.themedUniverseId) return entry.themedUniverseId;
  if (entry.kind === 'dark_souls') return 'dark_souls';
  if (entry.kind === 'south_park') return 'south_park';
  return 'story';
}
