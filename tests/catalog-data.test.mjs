import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)

function load(file, imports) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  new Function('exports', 'require', compiled)(exports, name => imports[name] ?? require(name))
  return exports
}

const data = load('lib/catalog-data.ts', {
  '@/lib/reviews': load('lib/reviews.ts', {}),
  '@/lib/variants': load('lib/variants.ts', {}),
})

const timestamp = iso => ({ toDate: () => new Date(iso) })

test('a stored product maps the same whichever SDK read it, and survives a JSON round trip', () => {
  const product = data.mapProductData('p1', {
    name: 'Jabón',
    pricePerUnit: 12.5,
    stockQuantity: 3,
    categoryId: 'c1',
    active: true,
    images: [{ url: 'https://img/b', order: 1 }, { url: 'https://img/a', order: 0 }],
    ratingCount: 2,
    ratingSum: 9,
    createdAt: timestamp('2026-01-02T03:04:05.000Z'),
  })

  assert.equal(product.title, 'Jabón')
  assert.equal(product.price, 12.5)
  assert.deepEqual(product.images, ['https://img/a', 'https://img/b'])
  assert.equal(product.ratingAverage, 4.5)
  assert.equal(product.variants, null)

  // What travels through Next's data cache and the /api/catalog responses.
  const wire = JSON.parse(JSON.stringify(data.productToJson(product)))
  assert.equal(wire.createdAt, '2026-01-02T03:04:05.000Z')
  const revived = data.productFromJson(wire)
  assert.ok(revived.createdAt instanceof Date)
  assert.equal(revived.createdAt.getTime(), product.createdAt.getTime())
  assert.equal(revived.updatedAt, undefined)

  // Response.json() serialises Dates the same way, so the browser revives either.
  const viaResponse = data.productFromJson(JSON.parse(JSON.stringify(product)))
  assert.equal(viaResponse.createdAt.getTime(), product.createdAt.getTime())
})

test('a product is in the hero only when marked; older products have no mark', () => {
  assert.equal(data.mapProductData('p1', { name: 'A', showInHero: true }).showInHero, true)
  assert.equal(data.mapProductData('p2', { name: 'B' }).showInHero, false)
})

test('categories and reviews keep their dates through JSON', () => {
  const category = data.mapCategoryData('c1', { name: 'Aseo', slug: 'aseo', createdAt: timestamp('2026-03-01T00:00:00.000Z') })
  assert.equal(data.categoryFromJson(JSON.parse(JSON.stringify(data.categoryToJson(category)))).createdAt.toISOString(),
    '2026-03-01T00:00:00.000Z')

  const review = data.mapReviewData('r1', {
    productId: 'p1', userId: 'u1', rating: 4, hidden: false,
    createdAt: timestamp('2026-04-01T00:00:00.000Z'), updatedAt: timestamp('2026-04-02T00:00:00.000Z'),
  })
  const revived = data.reviewFromJson(JSON.parse(JSON.stringify(data.reviewToJson(review))))
  assert.equal(revived.updatedAt.toISOString(), '2026-04-02T00:00:00.000Z')
  assert.equal(revived.authorName, '')
})

test('listing filters survive the trip through the URL unchanged', () => {
  const filters = { categoryId: 'c1', minPrice: 5, maxPrice: 20, sortBy: 'price-desc', limit: 12 }
  const params = data.listingSearchParams(filters, 3)
  assert.equal(params.get('page'), '3')
  assert.deepEqual(data.parseListingSearchParams(params), filters)

  // Page 1 and absent filters stay out of the URL.
  const plain = data.listingSearchParams({ sortBy: 'newest' })
  assert.equal(plain.toString(), 'sort=newest&limit=12')
})

test('invalid listing parameters fall back to safe defaults', () => {
  const parsed = data.parseListingSearchParams(new URLSearchParams(
    'category=a/b&minPrice=-3&maxPrice=abc&sort=random&limit=5000'
  ))
  assert.deepEqual(parsed, { sortBy: 'newest', limit: data.CATALOG_MAX_LIMIT })

  assert.equal(data.parseListingSearchParams(new URLSearchParams('limit=0')).limit, data.CATALOG_PAGE_SIZE)
  assert.equal(data.parseListingSearchParams(new URLSearchParams('minPrice=0')).minPrice, 0)
})

test('a price range forces sorting by price (Firestore inequality rule)', () => {
  assert.deepEqual(data.resolveListingSort({ sortBy: 'newest' }), { field: 'createdAt', direction: 'desc' })
  assert.deepEqual(data.resolveListingSort({ sortBy: 'oldest' }), { field: 'createdAt', direction: 'asc' })
  assert.deepEqual(data.resolveListingSort({ sortBy: 'newest', minPrice: 1 }), { field: 'pricePerUnit', direction: 'asc' })
  assert.deepEqual(data.resolveListingSort({ sortBy: 'price-desc', maxPrice: 9 }), { field: 'pricePerUnit', direction: 'desc' })
})

test('related products leave out the product itself and stop at four', () => {
  const candidates = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }))
  assert.deepEqual(data.pickRelated({ id: 'b' }, candidates).map(p => p.id), ['a', 'c', 'd', 'e'])
  assert.deepEqual(data.pickRelated({ id: 'z' }, candidates).map(p => p.id), ['a', 'b', 'c', 'd'])
})
