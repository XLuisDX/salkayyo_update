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

const utils = load('lib/utils.ts', {})
const validation = load('lib/validation.ts', { '@/lib/reviews': load('lib/reviews.ts', { '@/lib/utils': utils }), '@/lib/delivery': load('lib/delivery.ts', {}) })
const reviews = { ...load('lib/reviews.ts', { '@/lib/utils': utils }), ...validation }

test('helpers used on every page do not load zod (keeps it out of the shared bundle)', () => {
  const noZod = new Proxy({}, { get() { throw new Error('zod was loaded') } })
  assert.doesNotThrow(() => load('lib/utils.ts', { zod: noZod }))
  assert.doesNotThrow(() => load('lib/reviews.ts', { zod: noZod }))
})

test('author names are shortened to first name and last initial', () => {
  assert.equal(reviews.abbreviateName('Ana Buyer'), 'Ana B.')
  assert.equal(reviews.abbreviateName('  ana   maría lópez '), 'Ana L.')
  assert.equal(reviews.abbreviateName('Cher'), 'Cher')
  assert.equal(reviews.abbreviateName(''), '')
  assert.equal(reviews.abbreviateName(undefined), '')
})

test('review input trims the comment and defaults it to empty', () => {
  assert.equal(reviews.reviewInput.parse({ productId: 'p1', rating: 5, comment: '  hola  ' }).comment, 'hola')
  assert.equal(reviews.reviewInput.parse({ productId: 'p1', rating: 5, comment: '   ' }).comment, '')
  assert.equal(reviews.reviewInput.parse({ productId: 'p1', rating: 1 }).comment, '')
  assert.equal(reviews.reviewInput.parse({ productId: 'p1', rating: 3, comment: '<b>hi</b>' }).comment, '<b>hi</b>')
})

test('review input rejects bad ratings, long comments and bad product ids', () => {
  for (const rating of [0, 6, 4.5, '5', undefined]) {
    assert.equal(reviews.reviewInput.safeParse({ productId: 'p1', rating }).success, false, `rating ${rating}`)
  }
  const long = 'x'.repeat(reviews.REVIEW_COMMENT_MAX + 1)
  assert.equal(reviews.REVIEW_COMMENT_MAX, 1000)
  assert.equal(reviews.reviewInput.safeParse({ productId: 'p1', rating: 5, comment: long }).success, false)
  assert.equal(reviews.reviewInput.safeParse({ productId: 'p1', rating: 5, comment: 'x'.repeat(1000) }).success, true)
  for (const productId of ['a/b', '', '..']) {
    assert.equal(reviews.reviewInput.safeParse({ productId, rating: 5 }).success, false, `productId ${productId}`)
  }
})

/**
 * In-memory Firestore. `buyer` (Ana Buyer) has a delivered order with product
 * `item`; `other` has a delivered order with `gadget`. Transactions run one at a
 * time, like Firestore's serialized retries.
 */
function fixture({ orders } = {}) {
  const records = new Map([
    ['products/item', { title: 'Item', price: 10 }],
    ['products/gadget', { title: 'Gadget', price: 20 }],
    ['users/buyer', { name: 'Ana Buyer' }],
    ['users/other', { name: 'Otro Cliente' }],
    ...(orders ?? [
      ['orders/o1', { userId: 'buyer', status: 'delivered', items: [{ productId: 'item', quantity: 1 }] }],
      ['orders/o2', { userId: 'other', status: 'delivered', items: [{ productId: 'gadget', quantity: 1 }] }],
    ]),
  ])
  const snapshot = reference => ({
    id: reference.id,
    ref: reference,
    exists: records.has(reference.path),
    data: () => structuredClone(records.get(reference.path)),
  })
  const ref = (collection, id) => ({ id, path: collection + '/' + id, async get() { return snapshot(this) } })
  const query = (name, filters) => ({
    where: (field, op, value) => {
      assert.equal(op, '==')
      return query(name, [...filters, [field, value]])
    },
    async get() {
      const docs = [...records.keys()]
        .filter(path => path.startsWith(name + '/'))
        .map(path => snapshot(ref(name, path.slice(name.length + 1))))
        .filter(doc => filters.every(([field, value]) => doc.data()[field] === value))
      return { docs, empty: docs.length === 0 }
    },
  })
  let transactions = Promise.resolve()
  const db = {
    collection: name => ({ doc: id => ref(name, id), ...query(name, []) }),
    runTransaction(operation) {
      const result = transactions.then(async () => {
        const writes = new Map()
        const value = await operation({
          get: async reference => snapshot(reference),
          set(reference, fields) { writes.set(reference.path, fields) },
          update(reference, fields) {
            if (!records.has(reference.path)) throw new Error('NOT_FOUND ' + reference.path)
            writes.set(reference.path, { ...(writes.get(reference.path) ?? records.get(reference.path)), ...fields })
          },
          delete(reference) { writes.set(reference.path, null) },
        })
        for (const [path, record] of writes) {
          if (record === null) records.delete(path)
          else records.set(path, record)
        }
        return value
      })
      transactions = result.catch(() => {})
      return result
    },
  }
  const server = load('lib/server/reviews.ts', {
    '@/firebase/admin': { getAdminDb: () => db },
    '@/lib/reviews': reviews,
    'firebase-admin/firestore': { FieldValue: { serverTimestamp: () => 'now' } },
  })
  return {
    records,
    server,
    review: (uid = 'buyer', product = 'item') => records.get(`reviews/${product}_${uid}`),
    rating: (product = 'item') => {
      const { ratingCount = 0, ratingSum = 0 } = records.get('products/' + product) ?? {}
      return { ratingCount, ratingSum }
    },
    write: (rating, comment = '', uid = 'buyer', productId = 'item') =>
      server.upsertReview(uid, { productId, rating, comment }),
  }
}

test('a buyer of a delivered order writes a review and the product rating counts it', async () => {
  const shop = fixture()
  const review = await shop.write(4, 'Muy bueno')
  assert.equal(review.id, 'item_buyer')
  assert.equal(review.authorName, 'Ana B.')
  assert.equal(review.rating, 4)
  assert.equal(review.comment, 'Muy bueno')
  assert.equal(review.hidden, false)
  assert.equal(shop.review().userId, 'buyer')
  assert.equal(shop.review().productId, 'item')
  assert.equal(shop.review().hidden, false)
  assert.deepEqual(shop.rating(), { ratingCount: 1, ratingSum: 4 })
})

test('editing a review replaces its rating and keeps its creation date', async () => {
  const shop = fixture()
  await shop.write(4)
  shop.records.set('reviews/item_buyer', { ...shop.review(), createdAt: 'first' })
  await shop.write(2, 'Cambié de opinión')
  assert.deepEqual(shop.rating(), { ratingCount: 1, ratingSum: 2 })
  assert.equal(shop.review().createdAt, 'first')
  assert.equal(shop.review().comment, 'Cambié de opinión')
})

test('customers who have not received the product may review it, without the verified-purchase mark', async () => {
  const cases = {
    'no orders': [],
    'order not delivered yet': [['orders/o1', { userId: 'buyer', status: 'shipped', items: [{ productId: 'item' }] }]],
    "someone else's order": [['orders/o1', { userId: 'other', status: 'delivered', items: [{ productId: 'item' }] }]],
    'order without the product': [['orders/o1', { userId: 'buyer', status: 'delivered', items: [{ productId: 'gadget' }] }]],
  }
  for (const [label, orders] of Object.entries(cases)) {
    const shop = fixture({ orders })
    assert.equal(await shop.server.hasReceivedProduct('buyer', 'item'), false, label)
    const review = await shop.write(5)
    assert.equal(review.verifiedPurchase, false, label)
    assert.equal(shop.review().verifiedPurchase, false, label)
    assert.deepEqual(shop.rating(), { ratingCount: 1, ratingSum: 5 }, label)
  }
})

test('a review is marked as a verified purchase only when the author received the product', async () => {
  const shop = fixture()
  assert.equal(await shop.server.hasReceivedProduct('buyer', 'item'), true)
  assert.equal((await shop.write(5)).verifiedPurchase, true)
  assert.equal(shop.review().verifiedPurchase, true)

  // Reviewed before buying, then the order was delivered: the next edit earns the mark.
  const later = fixture({ orders: [] })
  await later.write(4)
  assert.equal(later.review().verifiedPurchase, false)
  later.records.set('orders/o1', { userId: 'buyer', status: 'delivered', items: [{ productId: 'item' }] })
  await later.write(5)
  assert.equal(later.review().verifiedPurchase, true)
})

test('reviews stored before non-buyers could review keep the verified-purchase mark', async () => {
  const shop = fixture()
  shop.records.set('reviews/item_buyer', { productId: 'item', userId: 'buyer', rating: 5, hidden: false, createdAt: 'old' })
  assert.equal((await shop.server.getOwnReview('buyer', 'item')).verifiedPurchase, true)
})

test('reviewing a product that no longer exists is a 404', async () => {
  const shop = fixture()
  shop.records.delete('products/item')
  await assert.rejects(shop.write(5), { status: 404 })
  assert.equal(shop.review(), undefined)
})

test('a double-submitted first review is stored and counted once', async () => {
  const shop = fixture()
  await Promise.all([shop.write(5), shop.write(5)])
  assert.deepEqual(shop.rating(), { ratingCount: 1, ratingSum: 5 })
})

test('hiding and showing are idempotent and move the review in and out of the rating', async () => {
  const shop = fixture()
  await shop.write(3)
  await shop.server.setReviewHidden('item_buyer', true)
  await shop.server.setReviewHidden('item_buyer', true)
  assert.equal(shop.review().hidden, true)
  assert.deepEqual(shop.rating(), { ratingCount: 0, ratingSum: 0 })
  await shop.server.setReviewHidden('item_buyer', false)
  await shop.server.setReviewHidden('item_buyer', false)
  assert.equal(shop.review().hidden, false)
  assert.deepEqual(shop.rating(), { ratingCount: 1, ratingSum: 3 })
})

test('an author editing a hidden review cannot unhide it', async () => {
  const shop = fixture()
  await shop.write(1, 'spam')
  await shop.server.setReviewHidden('item_buyer', true)
  const edited = await shop.write(5, 'otra vez spam')
  assert.equal(edited.hidden, true)
  assert.equal(shop.review().hidden, true)
  assert.deepEqual(shop.rating(), { ratingCount: 0, ratingSum: 0 })
})

test('deleting a review removes it from the rating only if it was visible', async () => {
  const shop = fixture()
  await shop.write(4)
  await shop.server.deleteOwnReview('buyer', 'item')
  assert.equal(shop.review(), undefined)
  assert.deepEqual(shop.rating(), { ratingCount: 0, ratingSum: 0 })
  await shop.server.deleteOwnReview('buyer', 'item') // nothing left: no-op

  await shop.write(2)
  await shop.server.setReviewHidden('item_buyer', true)
  await shop.server.deleteReview('item_buyer')
  assert.equal(shop.review(), undefined)
  assert.deepEqual(shop.rating(), { ratingCount: 0, ratingSum: 0 })
})

test('an admin can delete a review whose product was removed from the catalog', async () => {
  const shop = fixture()
  await shop.write(4)
  shop.records.delete('products/item')
  await shop.server.deleteReview('item_buyer')
  assert.equal(shop.review(), undefined)
})

test('a customer reads back their own review, or null', async () => {
  const shop = fixture()
  assert.equal(await shop.server.getOwnReview('buyer', 'item'), null)
  await shop.write(5, 'Genial')
  const own = await shop.server.getOwnReview('buyer', 'item')
  assert.equal(own.rating, 5)
  assert.equal(own.comment, 'Genial')
  assert.ok(own.createdAt instanceof Date)
})

test('review ids and rating averages', () => {
  assert.equal(reviews.reviewId('p1', 'u1'), 'p1_u1')
  assert.equal(reviews.ratingAverage(13, 3), 4.3)
  assert.equal(reviews.ratingAverage(0, 0), 0)
  assert.equal(reviews.ratingAverage(5, 1), 5)
})
