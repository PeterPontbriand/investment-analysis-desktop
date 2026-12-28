// Ordering a table's rows by one header at a time. The sort only orders what the
// engine sent; it computes nothing.
export type SortDirection = 'ascending' | 'descending';
export type TableSort<Key> = { key: Key; direction: SortDirection };

// The next state when a sort control is activated: ascending on a new column,
// and the opposite direction on a repeated activation of the same column. The
// engine's own order is the state before the first activation only.
export function nextSort<Key>(
  current: TableSort<Key> | null,
  key: Key,
  same: (a: Key, b: Key) => boolean = (a, b) => a === b,
): TableSort<Key> {
  if (current === null || !same(current.key, key))
    return { key, direction: 'ascending' };
  return {
    key,
    direction: current.direction === 'ascending' ? 'descending' : 'ascending',
  };
}

// The direction a header shows: that of the sort when it is on this key.
export function directionOf<Key>(
  current: TableSort<Key> | null,
  key: Key,
  same: (a: Key, b: Key) => boolean = (a, b) => a === b,
): SortDirection | null {
  return current !== null && same(current.key, key) ? current.direction : null;
}

// The items in the order given. Numbers order by value and text by the
// locale's collation. An item with no value under the key goes last in either
// direction; items equal under the key keep the engine's order.
export function sortItems<Item, Key>(
  items: Item[],
  sort: TableSort<Key> | null,
  valueOf: (item: Item, key: Key) => number | string | null,
  compareText: (a: string, b: string) => number,
): Item[] {
  if (sort === null) return items;
  const sign = sort.direction === 'ascending' ? 1 : -1;
  return items
    .map((item, index) => ({ item, index, value: valueOf(item, sort.key) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value === b.value) return a.index - b.index;
        return a.value === null ? 1 : -1;
      }
      const order =
        typeof a.value === 'number' && typeof b.value === 'number'
          ? a.value - b.value
          : compareText(String(a.value), String(b.value));
      return order === 0 ? a.index - b.index : order * sign;
    })
    .map((entry) => entry.item);
}
