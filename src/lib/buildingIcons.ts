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
}
