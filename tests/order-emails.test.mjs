import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

function loadFunctionModule(file, imports, fetch) {
  const text = readFileSync(new URL('../functions/src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(text, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const exports = {}
  const require = name => {
    if (!(name in imports)) throw new Error(`${file} imports ${name}, which the test does not stub`)
    return imports[name]
  }
  new Function('exports', 'require', 'fetch', compiled)(exports, require, fetch)
  return exports
}

/** The Firebase modules functions/src/index.ts imports, backed by `db` and `triggers`. */
function firebaseStubs({ db, triggers, serverTimestamp }) {
  return {
    './email-templates': loadFunctionModule('email-templates.ts', {}),
    'firebase-admin/app': { initializeApp() {} },
    'firebase-admin/auth': { getAuth: () => ({ getUser: async () => ({ email: 'buyer@example.test' }) }) },
    'firebase-admin/firestore': { getFirestore: () => db, FieldValue: { serverTimestamp } },
    'firebase-functions/v1': {
      runWith: () => ({ firestore: { document: () => triggers } }),
      pubsub: { schedule: () => ({ onRun: fn => fn }) },
    },
  }
}

test('customer receives one branded email for each confirmed order milestone', async () => {
  const delivered = new Set()
  const emails = []
  const db = {
    collection: () => ({ doc: id => ({
      get: async () => ({ exists: delivered.has(id) }),
      set: async () => { delivered.add(id) },
    }) }),
  }
  const functions = loadFunctionModule('index.ts', firebaseStubs({
    db,
    triggers: { onWrite: fn => fn, onUpdate: fn => fn, onCreate: fn => fn },
    serverTimestamp: () => 1,
  }), async (_url, options) => {
    emails.push(JSON.parse(options.body))
    return Response.json({ id: 'accepted' })
  })
  const order = {
    userId: 'buyer', items: [{ productId: 'item', title: 'Example', quantity: 1, price: 10 }],
    subtotal: 10, tax: 0.9, total: 10.9, paymentMethod: 'whatsapp',
    recipientData: { fullName: 'Buyer', address: 'Example Street' },
  }
  const event = (before, after) => ({ before: { data: () => before }, after: { data: () => after } })
  const context = { params: { orderId: 'test-order' }, timestamp: '2026-11-25T00:00:00Z' }
  const unpaid = { ...order, status: 'pending' }
  await functions.onPaidOrderCreated({ data: () => unpaid }, context)
  assert.equal(emails.length, 0)
  // The admin marks a WhatsApp order paid by hand: there is no payment id.
  const paid = { ...order, status: 'paid' }
  const shipped = { ...paid, status: 'shipped' }
  const deliveredOrder = { ...shipped, status: 'delivered' }
  await functions.onPaidOrderCreated({ data: () => paid }, context)
  for (const [handler, before, after] of [
    [functions.onOrderPaid, unpaid, paid],
    [functions.onOrderShipped, paid, shipped],
    [functions.onOrderDelivered, shipped, deliveredOrder],
  ]) {
    await handler(event(before, after), context)
    await handler(event(before, after), context)
  }
  const customer = emails.filter(mail => mail.to === 'buyer@example.test')
  assert.equal(customer.length, 3)
  assert.match(customer[0].subject, /Pedido confirmado/)
  assert.match(customer[1].subject, /ha sido enviado/)
  assert.match(customer[2].subject, /ha sido entregado/)
  for (const { html } of customer) {
    assert.match(html, /logo-email\.png/)
    assert.match(html, /#141414/)
    assert.match(html, /#99FF00/)
  }
  assert.match(customer[0].html, /\/es\/orders\/test-order/)
  assert.doesNotMatch(customer[1].html, /Rastrear mi pedido|\/es\/orders\/test-order/)
  assert.doesNotMatch(customer[2].html, /Ver mi pedido|\/es\/orders\/test-order/)
})

test('cancelling a WhatsApp order gives its reserved stock back exactly once', async () => {
  const records = new Map([
    ['orders/test-order', {
      userId: 'buyer', status: 'cancelled', inventoryReserved: true, total: 32.7,
      items: [{ productId: 'a', variantId: 'red', quantity: 2 }, { productId: 'b', quantity: 1 }, { productId: 'gone', quantity: 4 }, { productId: 'a', variantId: 'blue', quantity: 3 }],
      recipientData: { fullName: 'Buyer' },
    }],
    ['products/a', { stockQuantity: 3 }],
    ['products/b', { stock: 0 }],
  ])
  const emails = []
  const ref = path => ({ path })
  const snapshot = reference => ({
    ref: reference,
    exists: records.has(reference.path),
    data: () => structuredClone(records.get(reference.path)),
  })
  const db = {
    collection: name => ({ doc: id => ({
      ...ref(name + '/' + id),
      get: async () => ({ exists: records.has('emails/' + id) }),
      set: async () => { records.set('emails/' + id, {}) },
    }) }),
    async runTransaction(operation) {
      const writes = []
      await operation({
        get: async reference => snapshot(reference),
        getAll: async (...references) => references.map(snapshot),
        update: (reference, fields) => writes.push([reference.path, fields]),
      })
      for (const [path, fields] of writes) records.set(path, { ...records.get(path), ...fields })
    },
  }
  const functions = loadFunctionModule('index.ts', firebaseStubs({
    db,
    triggers: { onUpdate: fn => fn, onCreate: fn => fn },
    serverTimestamp: () => 'now',
  }), async (_url, options) => {
    emails.push(JSON.parse(options.body))
    return Response.json({ id: 'accepted' })
  })
  const before = { ...records.get('orders/test-order'), status: 'pending' }
  const change = {
    before: { data: () => before },
    after: { data: () => records.get('orders/test-order'), ref: ref('orders/test-order') },
  }
  const context = { params: { orderId: 'test-order' }, eventId: 'event-1' }
  await functions.onOrderCancelled(change, context)
  await functions.onOrderCancelled(change, context)
  assert.equal(records.get('products/a').stockQuantity, 8, 'both options of a return to its one stock')
  assert.equal(records.get('products/b').stockQuantity, 1)
  assert.equal(records.has('products/gone'), false)
  assert.equal(records.get('orders/test-order').inventoryReserved, false)
  assert.equal(emails.length, 1)
  assert.match(emails[0].subject, /ha sido cancelado/)
})

test('order confirmation shows delivery instead of tax, and older orders keep their tax', () => {
  const { orderConfirmationTemplate } = loadFunctionModule('email-templates.ts', {})
  const recipient = { fullName: 'Ana', address: 'Calle 1', city: 'Palmira', state: 'Cienfuegos', zipCode: '', country: 'Cuba', phone: '1' }
  const items = [{ title: 'Item', quantity: 2, price: 10 }]
  const euros = orderConfirmationTemplate('order-eur', 'Ana', items,
    { currency: 'EUR', subtotal: 20, taxRate: 9, tax: 1.8, deliveryFee: 5, total: 26.8 }, recipient, 'https://shop.test')
  assert.match(euros, /Impuestos \(9%\)/)
  assert.match(euros, /€26\.80/)
  assert.match(euros, /€5\.00/)
  const current = orderConfirmationTemplate('order-1', 'Ana', items,
    { subtotal: 20, tax: 0, deliveryFee: 5, deliveryMunicipality: 'Palmira', total: 25 }, recipient, 'https://shop.test')
  assert.match(current, /Domicilio \(Palmira\)/)
  assert.match(current, /\$5\.00/)
  assert.match(current, /\$25\.00/)
  assert.doesNotMatch(current, /Impuesto/)
  const free = orderConfirmationTemplate('order-2', 'Ana', items,
    { subtotal: 20, tax: 0, deliveryFee: 0, deliveryMunicipality: 'Cienfuegos', total: 20 }, recipient, 'https://shop.test')
  assert.match(free, /Domicilio \(Cienfuegos\)/)
  assert.match(free, /Gratis/)
  const older = orderConfirmationTemplate('order-3', 'Ana', items,
    { subtotal: 20, tax: 1.8, total: 21.8 }, recipient, 'https://shop.test')
  assert.match(older, /Impuesto/)
  assert.match(older, /\$1\.80/)
  assert.doesNotMatch(older, /Domicilio/)
})

test('order confirmation names the chosen option under the product', () => {
  const { orderConfirmationTemplate } = loadFunctionModule('email-templates.ts', {})
  const recipient = { fullName: 'Ana', address: 'Calle 1', city: 'Palmira', state: 'Cienfuegos', zipCode: '', country: 'Cuba', phone: '1' }
  const html = orderConfirmationTemplate('order-1', 'Ana', [
    { title: 'Hair clips', variant: 'Rojo <b>', variantLabel: 'Color', quantity: 2, price: 3 },
    { title: 'Jabón', quantity: 1, price: 2 },
  ], { subtotal: 8, tax: 0, deliveryFee: 0, total: 8 }, recipient, 'https://shop.test')
  assert.match(html, /Hair clips<br><span[^>]*>Color: Rojo &lt;b&gt;<\/span>/)
  assert.match(html, />Jabón<\/td>/)
})
