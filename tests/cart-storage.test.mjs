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
const store = load('lib/cart-storage.ts', { '@/lib/utils': utils })

/** In-memory stand-in for window.localStorage. */
function device(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  }
}

const product = (id, price = 10) => ({ id, title: id, price, images: [], stock: 0 })
const item = (id, quantity) => ({ product: product(id), quantity })
const ids = items => items.map(i => `${i.product.id}x${i.quantity}`)

test('each account and the guest have their own cart key', () => {
  assert.equal(store.cartStorageKey('userA'), 'salkayyo_cart:userA')
  assert.equal(store.cartStorageKey(null), 'salkayyo_cart:guest')
})

test("account B never sees account A's cart on the same device", () => {
  const storage = device()
  assert.deepEqual(store.loadCartForOwner(storage, 'A'), [])
  store.saveCartForOwner(storage, 'A', [item('shoes', 1)])
  // A logs out: the guest cart is shown.
  assert.deepEqual(store.loadCartForOwner(storage, null), [])
  // B logs in.
  assert.deepEqual(store.loadCartForOwner(storage, 'B'), [])
  // A comes back and finds their cart.
  assert.deepEqual(ids(store.loadCartForOwner(storage, 'A')), ['shoesx1'])
})

test('what a guest added moves into the account they log into, once', () => {
  const storage = device()
  store.saveCartForOwner(storage, 'A', [item('shoes', 1)])
  store.saveCartForOwner(storage, null, [item('shoes', 2), item('hat', 1)])
  assert.deepEqual(ids(store.loadCartForOwner(storage, 'A')), ['shoesx3', 'hatx1'])
  assert.deepEqual(ids(JSON.parse(storage.getItem('salkayyo_cart:A')).items), ['shoesx3', 'hatx1'])
  assert.deepEqual(store.loadCartForOwner(storage, null), [])
  assert.deepEqual(ids(store.loadCartForOwner(storage, 'B')), [])
})

test('merged quantities are capped at the per-order limit', () => {
  const merged = store.mergeCartItems([item('shoes', 990)], [item('shoes', 20)])
  assert.deepEqual(ids(merged), [`shoesx${utils.MAX_ORDER_QUANTITY}`])
})

test('the old shared cart goes to the account signed in when the app loads, otherwise it is dropped', () => {
  const legacy = JSON.stringify({ items: [item('shoes', 1)] })
  const signedIn = device({ salkayyo_cart: legacy })
  assert.deepEqual(ids(store.loadCartForOwner(signedIn, 'A')), ['shoesx1'])
  assert.equal(signedIn.getItem('salkayyo_cart'), null)

  const signedOut = device({ salkayyo_cart: legacy })
  assert.deepEqual(store.loadCartForOwner(signedOut, null), [])
  assert.equal(signedOut.getItem('salkayyo_cart'), null)
  assert.deepEqual(store.loadCartForOwner(signedOut, 'B'), [])
})

test('corrupt or unexpected stored carts load as empty', () => {
  for (const raw of ['not json', '{"items":"nope"}', '[1,2]', '{"items":[{"quantity":2}]}']) {
    assert.deepEqual(store.loadCartForOwner(device({ 'salkayyo_cart:A': raw }), 'A'), [], raw)
  }
})

test('the device keeps only the guest wishlist, handed over once at login', () => {
  const storage = device({ salkayyo_wishlist: JSON.stringify(['fromAccountA']) })
  // The old shared key may hold another account's list: it is discarded.
  assert.deepEqual(store.readGuestWishlist(storage), [])
  assert.equal(storage.getItem('salkayyo_wishlist'), null)
  store.writeGuestWishlist(storage, ['hat'])
  assert.deepEqual(store.takeGuestWishlist(storage), ['hat'])
  assert.deepEqual(store.takeGuestWishlist(storage), [])
})

test('the same product in two options stays two lines when carts merge', () => {
  const red = { ...item('clips', 1), variantId: 'red' }
  const blue = { ...item('clips', 2), variantId: 'blue' }
  const moreRed = { ...item('clips', 3), variantId: 'red' }
  const merged = store.mergeCartItems([red, blue], [moreRed, item('soap', 1)])
  assert.deepEqual(merged.map(i => `${i.product.id}/${i.variantId ?? '-'}x${i.quantity}`), ['clips/redx4', 'clips/bluex2', 'soap/-x1'])
})

test('stored lines with a malformed option are dropped', () => {
  const owner = device({
    'salkayyo_cart:guest': JSON.stringify({ items: [{ ...item('a', 1), variantId: 'red' }, { ...item('b', 1), variantId: '' }, { ...item('c', 1), variantId: 7 }] }),
  })
  assert.deepEqual(store.loadCartForOwner(owner, null).map(i => i.product.id), ['a'])
})
