import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)

function load(file, imports, globals = {}) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  const names = Object.keys(globals)
  new Function('exports', 'require', ...names, compiled)(
    exports, name => imports[name] ?? require(name), ...names.map(name => globals[name])
  )
  return exports
}

const utils = load('lib/utils.ts', {})
const deliveryModule = load('lib/delivery.ts', {})
const variantsModule = load('lib/variants.ts', {})

/**
 * In-memory Firestore. Product `item` costs $10.00, recipient `home` (Palmira)
 * belongs to `buyer`, and delivery to Palmira costs $5.00, so one item totals
 * $16.00 when paid from abroad (10% tax on products) and $15.00 from the island. `tracking` stands in for STOCK_TRACKING_ENABLED, so both
 * modes are covered whatever the shipped value. `delivery: null` removes the
 * delivery settings document.
 */
const PALMIRA_RECIPIENT = {
  userId: 'buyer', fullName: 'Ana Buyer', address: 'Calle 1 #23 e/ 4 y 6', city: 'Palmira',
  state: 'Cienfuegos', zipCode: '', country: 'Cuba', phone: '5355550100', municipality: 'palmira',
}

function fixture({ stock = 1, price = 10, active = true, tracking = true, recipient = {},
  delivery = { palmira: { enabled: true, priceCents: 500 } } } = {}) {
  const records = new Map([
    ['products/item', { title: 'Item', price, stockQuantity: stock, isActive: active, images: ['https://img/item.jpg'] }],
    ['recipients/home', { ...PALMIRA_RECIPIENT, ...recipient }],
    ...(delivery ? [['settings/delivery', { municipalities: delivery }]] : []),
  ])
  let nextId = 0
  const snapshot = reference => ({
    ref: reference,
    exists: records.has(reference.path),
    data: () => structuredClone(records.get(reference.path)),
  })
  const ref = (collection, id) => ({
    id,
    path: collection + '/' + id,
    async get() { return snapshot(this) },
  })
  let transactions = Promise.resolve()
  const db = {
    collection: name => ({ doc: id => ref(name, id ?? 'order-' + ++nextId) }),
    runTransaction(operation) {
      const result = transactions.then(async () => {
        const writes = new Map()
        const value = await operation({
          get: async reference => snapshot(reference),
          getAll: async (...references) => references.map(snapshot),
          update(reference, fields) {
            writes.set(reference.path, { ...(writes.get(reference.path) ?? records.get(reference.path)), ...fields })
          },
          create(reference, fields) {
            if (records.has(reference.path)) throw new Error('ALREADY_EXISTS ' + reference.path)
            writes.set(reference.path, fields)
          },
        })
        for (const [path, record] of writes) records.set(path, record)
        return value
      })
      transactions = result.catch(() => {})
      return result
    },
  }
  const orders = load('app/api/orders/_order.ts', {
    '@/lib/pricing': load('lib/pricing.ts', {}),
    '@/lib/catalog': load('lib/catalog.ts', {}),
    '@/firebase/admin': { getAdminDb: () => db, getAdminAuth: () => ({}) },
    '@/lib/utils': { ...utils, STOCK_TRACKING_ENABLED: tracking },
    '@/lib/delivery': deliveryModule,
    '@/lib/variants': variantsModule,
    '@/lib/validation': load('lib/validation.ts', { '@/lib/reviews': load('lib/reviews.ts', {}), '@/lib/delivery': deliveryModule }),
    'firebase-admin/firestore': { FieldValue: { serverTimestamp: () => 'now' } },
  })
  const input = (overrides = {}) => ({
    recipientId: 'home',
    items: [{ productId: 'item', quantity: 1 }],
    currency: 'USD',
    paymentLocation: 'abroad',
    expectedTotalCents: 1600,
    ...overrides,
  })
  const guestInput = (overrides = {}) => {
    const rest = input()
    delete rest.recipientId
    return {
      ...rest,
      recipient: {
        fullName: 'Ana Guest', reference: '85010112345', address: 'Calle 1 #23 e/ 4 y 6',
        municipality: 'palmira', phone: '5355550100',
      },
      ...overrides,
    }
  }
  return {
    records,
    schema: orders.orderInput,
    guestSchema: orders.guestOrderInput,
    input,
    guestInput,
    create: (uid = 'buyer', overrides) => orders.createPendingOrder(uid, input(overrides)),
    createGuest: overrides => orders.createGuestOrder(orders.guestOrderInput.parse(guestInput(overrides))),
    stock: () => records.get('products/item').stockQuantity,
    orders: () => [...records.keys()].filter(path => path.startsWith('orders/')),
  }
}

test('checkout requires a supported currency and an enabled EUR rate', async () => {
  const shop = fixture()
  for (const currency of [undefined, 'GBP', null]) {
    assert.equal(shop.schema.safeParse(shop.input({ currency })).success, false)
  }
  assert.equal(shop.schema.safeParse(shop.input({ currency: 'EUR' })).success, true)
  await assert.rejects(shop.create('buyer', { currency: 'EUR' }), { code: 'CART_CHANGED' })
  assert.deepEqual(shop.orders(), [])
})

test('EUR converts prices and delivery, taxes only goods and freezes the confirmed rates', async () => {
  const shop = fixture()
  shop.records.get('settings/delivery').pricing = { taxBps: { USD: 1000, EUR: 900 }, eurPerUsd: 0.92 }
  const order = await shop.create('buyer', { currency: 'EUR', expectedTotalCents: 1463 })
  assert.equal(order.items[0].price, 9.2)
  assert.equal(order.tax, 0.83)
  assert.equal(order.deliveryFee, 4.6)
  assert.equal(order.total, 14.63)
  const saved = shop.records.get('orders/order-1')
  assert.equal(saved.exchangeRate, 0.92)
  assert.equal(saved.currency, 'EUR')
  assert.equal(saved.taxRate, 9)
})

test('an order must say whether it is paid from the island or abroad', () => {
  const shop = fixture()
  for (const paymentLocation of [undefined, null, '', 'moon']) {
    assert.equal(shop.schema.safeParse(shop.input({ paymentLocation })).success, false, String(paymentLocation))
    assert.equal(shop.guestSchema.safeParse(shop.guestInput({ paymentLocation })).success, false, String(paymentLocation))
  }
})

test('orders paid from the island are not taxed, in either currency', async () => {
  const shop = fixture({ stock: 2 })
  shop.records.get('settings/delivery').pricing = { taxBps: { USD: 1000, EUR: 1000 }, eurPerUsd: 0.92 }
  const dollars = await shop.create('buyer', { paymentLocation: 'island', expectedTotalCents: 1500 })
  assert.deepEqual([dollars.tax, dollars.taxRate, dollars.deliveryFee, dollars.total], [0, 0, 5, 15])
  assert.equal(shop.records.get('orders/order-1').paymentLocation, 'island')
  const euros = await shop.create('buyer', { paymentLocation: 'island', currency: 'EUR', expectedTotalCents: 1380 })
  assert.deepEqual([euros.tax, euros.taxRate, euros.deliveryFee, euros.total], [0, 0, 4.6, 13.8])
})

test('guest orders follow the same payment location rule', async () => {
  const island = await fixture().createGuest({ paymentLocation: 'island', expectedTotalCents: 1500 })
  assert.deepEqual([island.tax, island.total, island.paymentLocation], [0, 15, 'island'])
  const abroad = await fixture().createGuest()
  assert.deepEqual([abroad.tax, abroad.total, abroad.paymentLocation], [1, 16, 'abroad'])
})

test('a total worked out for the other payment location is rejected', async () => {
  const shop = fixture()
  await assert.rejects(shop.create('buyer', { expectedTotalCents: 1500 }), { code: 'CART_CHANGED' })
  await assert.rejects(shop.create('buyer', { paymentLocation: 'island' }), { code: 'CART_CHANGED' })
  assert.deepEqual(shop.orders(), [])
})

test('payments from abroad are taxed 10% in both currencies by default', () => {
  assert.deepEqual(load('lib/pricing.ts', {}).defaultPricing.taxBps, { USD: 1000, EUR: 1000 })
})

test('custom rates override defaults and a stale total never reserves stock', async () => {
  const shop = fixture()
  shop.records.get('settings/delivery').pricing = { taxBps: { USD: 725, EUR: 0 }, eurPerUsd: null }
  await assert.rejects(shop.create(), { code: 'CART_CHANGED' })
  assert.equal(shop.stock(), 1)
  const order = await shop.create('buyer', { expectedTotalCents: 1573 })
  assert.equal(order.taxRate, 7.25)
  assert.equal(order.tax, 0.73)
})

test('orders snapshot the catalog name in the checkout language', async () => {
  const shop = fixture()
  shop.records.get('products/item').translations = { en: { name: 'Soap' }, es: { name: 'Jabón' } }
  const order = await shop.create('buyer', { locale: 'es' })
  assert.equal(order.items[0].title, 'Jabón')
  assert.equal(shop.records.get('orders/order-1').items[0].title, 'Jabón')
})

test('creates a pending WhatsApp order with untaxed delivery and product tax, and reserves its stock', async () => {
  const shop = fixture({ stock: 3 })
  const order = await shop.create('buyer', { items: [{ productId: 'item', quantity: 2 }], expectedTotalCents: 2700 })
  assert.equal(shop.stock(), 1)
  assert.deepEqual(order, {
    id: 'order-1',
    items: [{ productId: 'item', title: 'Item', quantity: 2, price: 10, image: 'https://img/item.jpg' }],
    recipientData: {
      fullName: 'Ana Buyer', address: 'Calle 1 #23 e/ 4 y 6', city: 'Palmira',
      state: 'Cienfuegos', zipCode: '', country: 'Cuba', phone: '5355550100',
    },
    currency: 'USD', paymentLocation: 'abroad', taxRate: 10, exchangeRate: 1,
    subtotal: 20, tax: 2, deliveryFee: 5, deliveryMunicipality: 'Palmira', total: 27,
  })
  const stored = shop.records.get('orders/order-1')
  assert.equal(stored.userId, 'buyer')
  assert.equal(stored.status, 'pending')
  assert.equal(stored.paymentMethod, 'whatsapp')
  assert.equal(stored.inventoryReserved, true)
  assert.equal(stored.totalCents, 2700)
  assert.equal(stored.tax, 2)
  assert.equal(stored.deliveryFee, 5)
  assert.equal(stored.deliveryMunicipality, 'Palmira')
})

test('a recipient without a municipality must be updated before ordering', async () => {
  for (const municipality of [undefined, '', 'havana']) {
    const shop = fixture({ recipient: { municipality } })
    await assert.rejects(shop.create(), { status: 400, code: 'MUNICIPALITY_REQUIRED' }, String(municipality))
    assert.deepEqual(shop.orders(), [])
  }
})

test('orders cannot go to a municipality without delivery', async () => {
  const cases = {
    'municipality turned off': { palmira: { enabled: false, priceCents: 500 } },
    'no price set': { palmira: { enabled: true, priceCents: null } },
    'other municipality only': { rodas: { enabled: true, priceCents: 300 } },
    'no delivery settings at all': null,
  }
  for (const [label, delivery] of Object.entries(cases)) {
    const shop = fixture({ delivery })
    await assert.rejects(shop.create(), { status: 409, code: 'DELIVERY_UNAVAILABLE' }, label)
    assert.deepEqual(shop.orders(), [], label)
  }
})

test('a delivery price change since the buyer saw the total is caught', async () => {
  const shop = fixture({ delivery: { palmira: { enabled: true, priceCents: 700 } } })
  await assert.rejects(shop.create(), { status: 409, code: 'CART_CHANGED' })
  assert.deepEqual(shop.orders(), [])
})

test('free delivery (price 0) charges only the products', async () => {
  const shop = fixture({ delivery: { palmira: { enabled: true, priceCents: 0 } } })
  const order = await shop.create('buyer', { expectedTotalCents: 1100 })
  assert.equal(order.deliveryFee, 0)
  assert.equal(order.total, 11)
})

test('rejects a recipient that belongs to someone else', async () => {
  const shop = fixture()
  await assert.rejects(shop.create('intruder'), { status: 404 })
  assert.equal(shop.stock(), 1)
  assert.deepEqual(shop.orders(), [])
})

test('rejects quantities above the available stock and inactive products', async () => {
  const shop = fixture({ stock: 1 })
  await assert.rejects(
    shop.create('buyer', { items: [{ productId: 'item', quantity: 2 }], expectedTotalCents: 2700 }),
    { status: 409, code: 'OUT_OF_STOCK' }
  )
  const hidden = fixture({ active: false })
  await assert.rejects(hidden.create(), { status: 409, code: 'OUT_OF_STOCK' })
  assert.deepEqual([...shop.orders(), ...hidden.orders()], [])
})

test('rejects a cart whose total no longer matches the catalog', async () => {
  const shop = fixture({ price: 12 })
  await assert.rejects(shop.create(), { status: 409, code: 'CART_CHANGED' })
  assert.equal(shop.stock(), 1)
  assert.deepEqual(shop.orders(), [])
})

test('two buyers cannot both reserve the last unit', async () => {
  const shop = fixture({ stock: 1 })
  const results = await Promise.allSettled([shop.create(), shop.create()])
  assert.deepEqual(results.map(result => result.status).sort(), ['fulfilled', 'rejected'])
  assert.equal(results.find(result => result.status === 'rejected').reason.code, 'OUT_OF_STOCK')
  assert.equal(shop.stock(), 0)
  assert.equal(shop.orders().length, 1)
})

test('with stock tracking paused, products order regardless of stock and nothing is reserved', async () => {
  const shop = fixture({ stock: 0, tracking: false })
  await shop.create('buyer', { items: [{ productId: 'item', quantity: 5 }], expectedTotalCents: 6000 })
  await shop.create()
  assert.equal(shop.stock(), 0)
  assert.equal(shop.orders().length, 2)
  assert.equal(shop.records.get('orders/order-1').inventoryReserved, false)

  const hidden = fixture({ active: false, tracking: false })
  await assert.rejects(hidden.create(), { status: 409, code: 'OUT_OF_STOCK' })
})

test('stock tracking ships paused and lets buyers order up to the per-order limit', () => {
  assert.equal(utils.STOCK_TRACKING_ENABLED, false)
  assert.equal(utils.purchasableStock({ stock: 0 }), utils.MAX_ORDER_QUANTITY)
})

test('rejects duplicate products in one cart', async () => {
  const shop = fixture({ stock: 5 })
  await assert.rejects(shop.create('buyer', {
    items: [{ productId: 'item', quantity: 1 }, { productId: 'item', quantity: 1 }],
    expectedTotalCents: 2180,
  }), { status: 400 })
  assert.equal(shop.stock(), 5)
})

test('the WhatsApp link carries recipient, summary and order link to the sales number', () => {
  const { whatsAppOrderUrl, WHATSAPP_ORDER_NUMBER } = load('lib/whatsapp.ts', { '@/lib/utils': utils, '@/lib/variants': variantsModule })
  const labels = {
    greeting: 'Hola, quiero hacer el pedido #{id}',
    recipient: 'Destinatario',
    phone: 'Tel',
    summary: 'Resumen del pedido',
    subtotal: 'Subtotal',
    tax: 'Impuestos',
    delivery: 'Domicilio ({municipality})',
    free: 'Gratis',
    total: 'Total',
    details: 'Ver detalles del pedido',
  }
  const t = (key, values = {}) => labels[key].replace(/\{(\w+)\}/g, (_, name) => values[name])
  const url = new URL(whatsAppOrderUrl({
    id: 'AbCdEfGh1234',
    items: [{ productId: 'item', title: 'Item', quantity: 2, price: 10, image: '' }],
    recipientData: {
      fullName: 'Ana Buyer', address: '1 Main St', city: 'Nashville',
      state: 'TN', zipCode: '37201', country: 'US', phone: '555-0100',
    },
    subtotal: 20, tax: 1.8, total: 21.8,
  }, 'https://salkayyo.com/es/orders/AbCdEfGh1234', t))
  assert.equal(WHATSAPP_ORDER_NUMBER, '34697204187')
  assert.equal(url.origin + url.pathname, 'https://wa.me/34697204187')
  const text = url.searchParams.get('text')
  assert.match(text, /pedido #AbCdEfGh/)
  for (const part of ['Ana Buyer', '1 Main St', 'Nashville, TN 37201', 'US', 'Tel: 555-0100',
    'Item x2', '$20.00', 'Subtotal: $20.00', 'Impuestos: $1.80', 'Total: $21.80',
    'https://salkayyo.com/es/orders/AbCdEfGh1234']) {
    assert.ok(text.includes(part), `message should include "${part}":\n${text}`)
  }
})

test('the WhatsApp message shows delivery for new orders and keeps tax for older ones', () => {
  const { whatsAppOrderUrl } = load('lib/whatsapp.ts', { '@/lib/utils': utils, '@/lib/variants': variantsModule })
  const labels = { greeting: 'Pedido #{id}', recipient: 'Destinatario', phone: 'Tel', summary: 'Resumen',
    subtotal: 'Subtotal', tax: 'Impuestos', delivery: 'Domicilio ({municipality})', free: 'Gratis', total: 'Total', details: 'Detalles',
    paymentLocation: 'Lugar de pago: {location}' }
  const t = (key, values = {}) => labels[key].replace(/\{(\w+)\}/g, (_, name) => values[name])
  const base = {
    id: 'AbCdEfGh1234', items: [{ productId: 'item', title: 'Item', quantity: 2, price: 10, image: '' }],
    recipientData: { fullName: 'Ana', address: 'Calle 1', city: 'Palmira', state: 'Cienfuegos', zipCode: '', country: 'Cuba', phone: '1' },
  }
  const text = order => new URL(whatsAppOrderUrl(order, 'https://shop.test/o', t)).searchParams.get('text')
  const euros = text({ ...base, currency: 'EUR', subtotal: 20, taxRate: 9, tax: 1.8, deliveryFee: 5, total: 26.8 })
  assert.ok(euros.includes('Impuestos (9%): €1.80'), euros)
  assert.ok(euros.includes('€26.80 EUR'), euros)
  const current = text({ ...base, subtotal: 20, tax: 0, deliveryFee: 5, deliveryMunicipality: 'Palmira', total: 25 })
  assert.ok(current.includes('Domicilio (Palmira): $5.00'), current)
  assert.ok(current.includes('Palmira, Cienfuegos'), current)
  assert.ok(!current.includes('Impuestos'), current)
  const free = text({ ...base, subtotal: 20, tax: 0, deliveryFee: 0, deliveryMunicipality: 'Lajas', total: 20 })
  assert.ok(free.includes('Domicilio (Lajas): Gratis'), free)
  const older = text({ ...base, subtotal: 20, tax: 1.8, total: 21.8 })
  assert.ok(older.includes('Impuestos: $1.80'), older)
  assert.ok(!older.includes('Domicilio'), older)
  assert.ok(!older.includes('Lugar de pago'), older)
  for (const paymentLocation of ['island', 'abroad']) {
    const located = text({ ...base, paymentLocation, subtotal: 20, tax: 0, deliveryFee: 5, total: 25 })
    assert.ok(located.includes('Lugar de pago: ' + paymentLocation), located)
  }
})

test('the stored address always matches the municipality the delivery was charged for', async () => {
  const shop = fixture({ recipient: { city: 'Rodas', state: 'La Habana', country: 'USA', zipCode: '10400' } })
  const order = await shop.create()
  assert.equal(order.deliveryMunicipality, 'Palmira')
  assert.equal(order.recipientData.city, 'Palmira')
  assert.equal(order.recipientData.state, 'Cienfuegos')
  assert.equal(order.recipientData.country, 'Cuba')
  assert.equal(order.recipientData.zipCode, '')
  assert.deepEqual(shop.records.get('orders/order-1').recipientData, order.recipientData)
})

function withColours(shop) {
  shop.records.get('products/item').variants = {
    label: { es: 'Color', en: 'Colour' },
    options: [
      { id: 'red', name: { es: 'Rojo', en: 'Red' }, image: 'https://img/red.jpg', available: true },
      { id: 'blue', name: { es: 'Azul', en: '' }, available: true },
      { id: 'black', name: { es: 'Negro', en: 'Black' }, available: false },
    ],
  }
  return shop
}

test('one product in two options is two order lines with the chosen option, and stock counts both', async () => {
  const shop = withColours(fixture({ stock: 5 }))
  const order = await shop.create('buyer', {
    locale: 'es',
    items: [{ productId: 'item', variantId: 'red', quantity: 2 }, { productId: 'item', variantId: 'blue', quantity: 1 }],
    expectedTotalCents: 3800,
  })
  assert.deepEqual(order.items, [
    { productId: 'item', title: 'Item', variantId: 'red', variant: 'Rojo', variantLabel: 'Color', quantity: 2, price: 10, image: 'https://img/red.jpg' },
    { productId: 'item', title: 'Item', variantId: 'blue', variant: 'Azul', variantLabel: 'Color', quantity: 1, price: 10, image: 'https://img/item.jpg' },
  ])
  assert.deepEqual(shop.records.get('orders/order-1').items, order.items)
  assert.equal(shop.stock(), 2)
})

test('option names are stored in the checkout language, falling back to Spanish', async () => {
  const shop = withColours(fixture({ tracking: false }))
  const order = await shop.create('buyer', {
    locale: 'en',
    items: [{ productId: 'item', variantId: 'red', quantity: 1 }, { productId: 'item', variantId: 'blue', quantity: 1 }],
    expectedTotalCents: 2700,
  })
  assert.deepEqual(order.items.map(item => `${item.variantLabel}: ${item.variant}`), ['Colour: Red', 'Colour: Azul'])
})

test('stock tracking counts every option of a product against its one stock', async () => {
  const shop = withColours(fixture({ stock: 2 }))
  await assert.rejects(shop.create('buyer', {
    items: [{ productId: 'item', variantId: 'red', quantity: 2 }, { productId: 'item', variantId: 'blue', quantity: 1 }],
    expectedTotalCents: 3800,
  }), { code: 'OUT_OF_STOCK' })
  assert.equal(shop.stock(), 2)
})

test('products with options need an available option; products without take none', async () => {
  const shop = withColours(fixture({ tracking: false }))
  for (const items of [
    [{ productId: 'item', quantity: 1 }],
    [{ productId: 'item', variantId: 'black', quantity: 1 }],
    [{ productId: 'item', variantId: 'green', quantity: 1 }],
  ]) {
    await assert.rejects(shop.create('buyer', { items }), { status: 409, code: 'OUT_OF_STOCK' }, JSON.stringify(items))
  }
  const plain = fixture({ tracking: false })
  await assert.rejects(plain.create('buyer', { items: [{ productId: 'item', variantId: 'red', quantity: 1 }] }), { code: 'OUT_OF_STOCK' })
  assert.equal(shop.orders().length + plain.orders().length, 0)
})

test('the same option twice in one cart is rejected as a duplicate', async () => {
  const shop = withColours(fixture({ tracking: false }))
  await assert.rejects(shop.create('buyer', {
    items: [{ productId: 'item', variantId: 'red', quantity: 1 }, { productId: 'item', variantId: 'red', quantity: 1 }],
    expectedTotalCents: 2700,
  }), { status: 400 })
})

test('the WhatsApp message names the chosen option', () => {
  const { whatsAppOrderUrl } = load('lib/whatsapp.ts', { '@/lib/utils': utils, '@/lib/variants': variantsModule })
  const url = new URL(whatsAppOrderUrl({
    id: 'AbCdEfGh1234',
    items: [
      { productId: 'item', title: 'Hair clips', variantId: 'red', variant: 'Rojo', variantLabel: 'Color', quantity: 2, price: 3, image: '' },
      { productId: 'soap', title: 'Jabón', quantity: 1, price: 2, image: '' },
    ],
    recipientData: { fullName: 'Ana', address: 'Calle 1', city: 'Palmira', state: 'Cienfuegos', zipCode: '', country: 'Cuba', phone: '1' },
    subtotal: 8, tax: 0, total: 8,
  }, 'https://salkayyo.com/es/orders/AbCdEfGh1234', key => key))
  const text = url.searchParams.get('text')
  assert.ok(text.includes('• Hair clips (Color: Rojo) x2 — $6.00'), text)
  assert.ok(text.includes('• Jabón x1 — $2.00'), text)
})

test('a guest order has no account, keeps the typed recipient and is priced like any order', async () => {
  const shop = fixture()
  const order = await shop.createGuest()
  assert.equal(order.total, 16)
  assert.equal(order.deliveryFee, 5)
  const saved = shop.records.get('orders/order-1')
  assert.equal(saved.guest, true)
  assert.equal('userId' in saved, false)
  assert.equal(saved.status, 'pending')
  assert.deepEqual(saved.recipientData, {
    fullName: 'Ana Guest', reference: '85010112345', address: 'Calle 1 #23 e/ 4 y 6', phone: '5355550100',
    city: 'Palmira', state: 'Cienfuegos', zipCode: '', country: 'Cuba',
  })
})

test('a guest order without an ID card stores no ID card', async () => {
  const shop = fixture()
  const recipient = shop.guestInput().recipient
  await shop.createGuest({ recipient: { ...recipient, reference: '' } })
  assert.equal('reference' in shop.records.get('orders/order-1').recipientData, false)
})

test('a guest order is checked against the catalog and delivery like a signed-in one', async () => {
  const shop = fixture({ delivery: { palmira: { enabled: false, priceCents: 500 } } })
  await assert.rejects(shop.createGuest(), { code: 'DELIVERY_UNAVAILABLE' })
  const priced = fixture()
  await assert.rejects(priced.createGuest({ expectedTotalCents: 999 }), { code: 'CART_CHANGED' })
  const inactive = fixture({ active: false })
  await assert.rejects(inactive.createGuest(), { code: 'OUT_OF_STOCK' })
  assert.deepEqual([...shop.orders(), ...priced.orders(), ...inactive.orders()], [])
})

test('a guest order needs a complete recipient in a municipality we deliver to', () => {
  const shop = fixture()
  const recipient = shop.guestInput().recipient
  assert.equal(shop.guestSchema.safeParse(shop.guestInput()).success, true)
  for (const change of [
    { reference: '1234' }, { reference: 'abcdefghijk' }, { municipality: 'havana' },
    { fullName: ' ' }, { address: 'abc' }, { phone: '12' },
  ]) {
    assert.equal(shop.guestSchema.safeParse(shop.guestInput({ recipient: { ...recipient, ...change } })).success, false,
      JSON.stringify(change))
  }
  // A wrong ID card number is still caught, but the ID card is optional.
  for (const reference of ['', '   ', undefined]) {
    assert.equal(shop.guestSchema.safeParse(shop.guestInput({ recipient: { ...recipient, reference } })).success, true,
      JSON.stringify(reference))
  }
  // A guest can't name someone else's saved recipient.
  assert.equal('recipientId' in shop.guestSchema.parse({ ...shop.guestInput(), recipientId: 'home' }), false)
})
