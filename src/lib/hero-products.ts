/** What the hero needs to choose a product; `Product` satisfies it. */
interface HeroCandidate {
  id: string
  categoryId: string
  images?: string[]
  isActive?: boolean
}

/**
 * The products shown in the home page hero:
 * 1. the ones the admin marked "show in hero" (`chosen`, in that order);
 * 2. if there are fewer than `count`, the newest product of each category the
 *    hero doesn't show yet, so it shows the store's range;
 * 3. then the newest of the rest.
 * Products without a photo or switched off are always skipped.
 */
export function pickHeroProducts<T extends HeroCandidate>(chosen: T[], newestFirst: T[], count: number): T[] {
  const usable = (product: T) => product.isActive !== false && Boolean(product.images?.[0])
  const picked: T[] = []
  const pickedIds = new Set<string>()
  const categories = new Set<string>()
  const add = (product: T) => {
    picked.push(product)
    pickedIds.add(product.id)
    categories.add(product.categoryId)
  }

  for (const product of chosen.filter(usable)) {
    if (picked.length === count) return picked
    if (!pickedIds.has(product.id)) add(product)
  }
  const rest = newestFirst.filter(product => usable(product) && !pickedIds.has(product.id))
  for (const product of rest) {
    if (picked.length === count) return picked
    if (!categories.has(product.categoryId)) add(product)
  }
  for (const product of rest) {
    if (picked.length === count) return picked
    if (!pickedIds.has(product.id)) add(product)
  }
  return picked
}
