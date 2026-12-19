import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/variants.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const variants = {}
new Function('exports', compiled.outputText)(variants)
const {
  parseVariants, variantText, requiresVariant, isPurchasableChoice,
  hasAvailableVariant, cartLineKey, orderItemLabel, MAX_VARIANT_OPTIONS,
} = variants

const clips = {
  variants: {
    label: { es: 'Color', en: 'Colour' },
    options: [
      { id: 'red', name: { es: 'Rojo', en: 'Red' }, image: 'https://x/red.jpg', available: true },
      { id: 'blue', name: { es: 'Azul', en: '' }, available: false },
      { id: 'black', name: { es: 'Negro', en: 'Black' } },
    ],
  },
}

test('products without usable options have no variants', () => {
  for (const raw of [undefined, null, 'x', {}, { options: [] }, { options: [{ id: '', name: { es: 'Rojo' } }] }, { options: [{ id: 'a', name: {} }] }]) {
    assert.equal(parseVariants(raw), undefined, JSON.stringify(raw))
  }
})

test('options are cleaned: duplicates dropped, availability defaults to on, label defaults to Color', () => {
  const parsed = parseVariants({
    options: [
      { id: 'red', name: { es: '  Rojo ', en: 'Red' }, image: '' },
      { id: 'red', name: { es: 'Otro rojo' } },
      { id: 'blue', name: { en: 'Blue' }, available: false, extra: 'ignored' },
    ],
  })
  assert.deepEqual(parsed, {
    label: { es: 'Color', en: 'Color' },
    options: [
      { id: 'red', name: { es: 'Rojo', en: 'Red' }, available: true },
      { id: 'blue', name: { es: '', en: 'Blue' }, available: false },
    ],
  })
})

test('the number of options is capped', () => {
  const options = Array.from({ length: MAX_VARIANT_OPTIONS + 5 }, (_, i) => ({ id: `o${i}`, name: { es: `O${i}` } }))
  assert.equal(parseVariants({ options }).options.length, MAX_VARIANT_OPTIONS)
})

test('option names fall back to the other language when one is blank', () => {
  assert.equal(variantText({ es: 'Azul', en: '' }, 'en'), 'Azul')
  assert.equal(variantText({ es: '', en: 'Blue' }, 'es'), 'Blue')
  assert.equal(variantText({ es: 'Rojo', en: 'Red' }, 'en'), 'Red')
})

test('a product with options needs an available option; one without takes none', () => {
  const product = { variants: parseVariants(clips.variants) }
  assert.equal(requiresVariant(product), true)
  assert.equal(isPurchasableChoice(product, 'red'), true)
  assert.equal(isPurchasableChoice(product, 'blue'), false, 'switched off')
  assert.equal(isPurchasableChoice(product, 'green'), false, 'unknown option')
  assert.equal(isPurchasableChoice(product, undefined), false, 'no choice made')

  const plain = { variants: null }
  assert.equal(requiresVariant(plain), false)
  assert.equal(isPurchasableChoice(plain, undefined), true)
  assert.equal(isPurchasableChoice(plain, 'red'), false)
})

test('a product is sold out only when every option is switched off', () => {
  assert.equal(hasAvailableVariant({ variants: parseVariants(clips.variants) }), true)
  assert.equal(hasAvailableVariant({}), true)
  const allOff = parseVariants({ options: [{ id: 'a', name: { es: 'A' }, available: false }] })
  assert.equal(hasAvailableVariant({ variants: allOff }), false)
})

test('cart lines and order labels distinguish options', () => {
  assert.equal(cartLineKey('p1'), 'p1')
  assert.notEqual(cartLineKey('p1', 'red'), cartLineKey('p1', 'blue'))
  assert.equal(orderItemLabel({ title: 'Hair clips' }), 'Hair clips')
  assert.equal(orderItemLabel({ title: 'Hair clips', variant: 'Rojo', variantLabel: 'Color' }), 'Hair clips (Color: Rojo)')
  assert.equal(orderItemLabel({ title: 'Hair clips', variant: 'Rojo' }), 'Hair clips (Rojo)')
})
