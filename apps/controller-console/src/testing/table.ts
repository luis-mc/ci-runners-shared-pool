// The name of a table column head without its sort mark (▲, ▼ or the faded ↕ of a sortable column, LOOK223).
export function headName(h: Element): string {
  return (h.querySelector('.ds-table__sort-label') ?? h).textContent ?? '';
}
