/** Darkens a `#rrggbb` hex color by `amount` (0-1), for deriving a shoreline stroke from a lake's fill. */
export function darkenHex(hex: string, amount = 0.3): string {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.round(((n >> 16) & 0xff) * (1 - amount))
  const g = Math.round(((n >> 8) & 0xff) * (1 - amount))
  const b = Math.round((n & 0xff) * (1 - amount))
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}
