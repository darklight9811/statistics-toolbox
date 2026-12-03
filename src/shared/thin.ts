/** At most `max` items evenly spread over the list, keeping both ends: for drawing huge sets as SVG. */
export function thin<T>(items: T[], max = 2000): T[] {
  if (items.length <= max) return items
  const step = (items.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, i) => items[Math.round(i * step)])
}
