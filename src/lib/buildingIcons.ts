import type { PlaceableKind } from '../types'

/** Placeable kinds rendered as a plate with this icon on it, instead of a hand-drawn CSS shape. */
export const BUILDING_ICONS: Partial<Record<PlaceableKind, string>> = {
  archery_range: '/building_icons/archery_range.png',
  bakery: '/building_icons/bakery.png',
  barracks_hall: '/building_icons/barracks.png',
  herbalist: '/building_icons/herbalist.png',
  mill: '/building_icons/mill.png',
  smith: '/building_icons/smith.png',
  stable: '/building_icons/staable.png',
  tavern: '/building_icons/tavern.png',
  trader: '/building_icons/trader.png',
  training: '/building_icons/training.png',
  wizard: '/building_icons/wizard.png',
  watchtower: '/building_icons/tower.png',
}

/** Background (and optional explicit border) for each icon building's plate. Border defaults to a darkened shade of the background when omitted. */
export const BUILDING_PLATE_COLORS: Partial<Record<PlaceableKind, { bg: string; border?: string }>> = {
  tavern: { bg: '#8a4a5a' },
  mill: { bg: '#d9b84a' },
  herbalist: { bg: '#5a8a4a' },
  archery_range: { bg: '#f5f0e4', border: '#b23b3b' },
  stable: { bg: '#a67c52' },
  wizard: { bg: '#7a4a9a' },
  smith: { bg: '#8a8a8a' },
  bakery: { bg: '#8a5a34' },
  training: { bg: '#c2703a' },
  trader: { bg: '#d9b84a' },
  barracks_hall: { bg: '#8a4a4a' },
  watchtower: { bg: '#6b6b6b' },
}
