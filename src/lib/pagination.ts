export type PageItem = number | 'ellipsis'

export function totalPages(totalItems: number, pageSize: number): number {
  return Math.max(1, Math.ceil(totalItems / pageSize))
}

/** Reads a 1-based page number from a query-string value; anything invalid is page 1. */
export function parsePage(value: string | null | undefined): number {
  if (!value || !/^\d+$/.test(value)) return 1
  return Math.max(1, Number(value))
}

/**
 * Page numbers to render: always the first and last page, the current page
 * with `siblings` neighbours on each side, and an ellipsis for any gap of two
 * or more pages (a gap of exactly one page shows that page instead).
 */
export function pageItems(current: number, total: number, siblings = 1): PageItem[] {
  if (total <= 1) return [1]
  const page = Math.min(Math.max(current, 1), total)
  const start = Math.max(2, page - siblings)
  const end = Math.min(total - 1, page + siblings)
  const items: PageItem[] = [1]

  if (start === 3) items.push(2)
  else if (start > 3) items.push('ellipsis')

  for (let n = start; n <= end; n++) items.push(n)

  if (end === total - 2) items.push(total - 1)
  else if (end < total - 2) items.push('ellipsis')

  items.push(total)
  return items
}
