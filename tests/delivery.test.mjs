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

const delivery = load('lib/delivery.ts', {})
const validation = load('lib/validation.ts', { '@/lib/reviews': load('lib/reviews.ts', {}), '@/lib/delivery': delivery })

const IDS = ['cienfuegos', 'abreus', 'aguada', 'cruces', 'cumanayagua', 'lajas', 'palmira', 'rodas']
const allOff = () => Object.fromEntries(IDS.map(id => [id, { enabled: false, priceCents: null }]))

test('the eight municipalities of Cienfuegos province, with display names', () => {
  assert.deepEqual(delivery.MUNICIPALITIES.map(m => m.id), IDS)
  assert.deepEqual(delivery.MUNICIPALITIES.map(m => m.name), [
    'Cienfuegos', 'Abreus', 'Aguada de Pasajeros', 'Cruces', 'Cumanayagua', 'Lajas', 'Palmira', 'Rodas',
  ])
  assert.equal(delivery.municipalityName('aguada'), 'Aguada de Pasajeros')
  assert.equal(delivery.municipalityName('x'), null)
  assert.equal(delivery.municipalityName(undefined), null)
})

test('missing or malformed settings mean no municipality is delivered to', () => {
  assert.deepEqual(delivery.parseDeliverySettings(undefined), allOff())
  assert.deepEqual(delivery.parseDeliverySettings({ municipalities: 'nope' }), allOff())
  const parsed = delivery.parseDeliverySettings({ municipalities: {
    palmira: { enabled: true, priceCents: 500 },
    rodas: { enabled: 'yes', priceCents: 300 },
    lajas: { enabled: true, priceCents: -1 },
    cruces: { enabled: true, priceCents: 2.5 },
    bogus: { enabled: true, priceCents: 100 },
  } })
  assert.deepEqual(parsed.palmira, { enabled: true, priceCents: 500 })
  assert.deepEqual(parsed.rodas, { enabled: false, priceCents: 300 })
  assert.deepEqual(parsed.lajas, { enabled: true, priceCents: null })
  assert.deepEqual(parsed.cruces, { enabled: true, priceCents: null })
  assert.equal('bogus' in parsed, false)
})

test('delivery fee: a price for enabled municipalities, free when 0, otherwise unavailable', () => {
  const settings = { ...allOff(), palmira: { enabled: true, priceCents: 500 }, cienfuegos: { enabled: true, priceCents: 0 },
    rodas: { enabled: false, priceCents: 300 }, lajas: { enabled: true, priceCents: null } }
  assert.equal(delivery.deliveryFeeCents(settings, 'palmira'), 500)
  assert.equal(delivery.deliveryFeeCents(settings, 'cienfuegos'), 0)
  assert.equal(delivery.deliveryFeeCents(settings, 'rodas'), null)
  assert.equal(delivery.deliveryFeeCents(settings, 'lajas'), null)
  assert.equal(delivery.deliveryFeeCents(settings, 'bogus'), null)
  assert.equal(delivery.deliveryFeeCents(settings, undefined), null)
})

test('admin input must list every municipality, whole-cent prices, and a price when enabled', () => {
  const valid = { ...allOff(), palmira: { enabled: true, priceCents: 500 } }
  assert.equal(validation.deliverySettingsInput.safeParse(valid).success, true)
  const bad = {
    'extra municipality': { ...valid, bogus: { enabled: false, priceCents: null } },
    'missing municipality': Object.fromEntries(Object.entries(valid).filter(([id]) => id !== 'rodas')),
    'negative price': { ...valid, rodas: { enabled: false, priceCents: -5 } },
    'fractional cents': { ...valid, rodas: { enabled: false, priceCents: 2.5 } },
    'too expensive': { ...valid, rodas: { enabled: false, priceCents: 100001 } },
    'enabled without price': { ...valid, rodas: { enabled: true, priceCents: null } },
  }
  for (const [label, input] of Object.entries(bad)) {
    assert.equal(validation.deliverySettingsInput.safeParse(input).success, false, label)
  }
})

test('the delivery module does not load zod', () => {
  const noZod = new Proxy({}, { get() { throw new Error('zod was loaded') } })
  assert.doesNotThrow(() => load('lib/delivery.ts', { zod: noZod }))
})

test('after completing an address the buyer can only be sent back to checkout', () => {
  const { safeReturnTo } = load('lib/return-to.ts', {})
  assert.equal(safeReturnTo('/checkout'), '/checkout')
  for (const value of [null, undefined, '', '/recipients', 'https://evil.test', '//evil.test', '/checkout/../admin']) {
    assert.equal(safeReturnTo(value), null, String(value))
  }
})
