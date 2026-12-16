/**
 * First item shown by a row that displays `size` items out of `count`. The highlight walks to the
 * edge of the row before the row moves, then each step scrolls it by one: the row never recentres.
 * `more`: the last item is the "?" (never selected); it shows as soon as its neighbour is picked.
 */
export function stripStart(first: number, selected: number, count: number, size: number, more: boolean): number {
  const lastNeeded = more && selected === count - 2 ? selected + 1 : selected;
  const scrolled = Math.min(selected, Math.max(first, lastNeeded - size + 1));
  return Math.max(0, Math.min(count - size, scrolled));
}
