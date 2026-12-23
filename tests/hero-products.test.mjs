import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

function load(file) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  new Function('exports', 'require', compiled)(exports, name => { throw new Error('unexpected import ' + name) })
  return exports
}

const { pickHeroProducts } = load('lib/hero-products.ts')

const product = (id, categoryId, extra = {}) => ({ id, categoryId, images: [`/${id}.png`], ...extra })
const ids = products => products.map(p => p.id)

test('with nothing marked, the hero shows the newest product of each category, newest first', () => {
  const newestFirst = [
    product('perfume-2', 'perfume'), product('perfume-1', 'perfume'),
    product('makeup-1', 'makeup'), product('clean-1', 'cleaning'),
    product('hair-1', 'hair'), product('extra-1', 'extra'),
  ]
  assert.deepEqual(ids(pickHeroProducts([], newestFirst, 4)), ['perfume-2', 'makeup-1', 'clean-1', 'hair-1'])
})

test('with fewer categories than tiles, the newest remaining products fill the gaps', () => {
  const newestFirst = [
    product('p3', 'perfume'), product('p2', 'perfume'), product('m1', 'makeup'), product('p1', 'perfume'),
  ]
  assert.deepEqual(ids(pickHeroProducts([], newestFirst, 4)), ['p3', 'm1', 'p2', 'p1'])
})

test('products marked "show in hero" come first, even several from one category', () => {
  const chosen = [product('perfume-a', 'perfume'), product('perfume-b', 'perfume'), product('soap', 'cleaning')]
  const newestFirst = [product('perfume-new', 'perfume'), product('makeup-new', 'makeup'), product('soap', 'cleaning')]
  // The gap goes to a category the marked products don't already show.
  assert.deepEqual(ids(pickHeroProducts(chosen, newestFirst, 4)), ['perfume-a', 'perfume-b', 'soap', 'makeup-new'])
})

test('only as many marked products as there are tiles are shown', () => {
  const chosen = ['a', 'b', 'c', 'd', 'e'].map(id => product(id, id))
  assert.deepEqual(ids(pickHeroProducts(chosen, [product('new', 'x')], 4)), ['a', 'b', 'c', 'd'])
})

test('products without a photo or switched off never reach the hero, even when marked', () => {
  const unusable = [
    product('no-photo', 'a', { images: [] }), product('blank-photo', 'b', { images: [''] }),
    product('off', 'c', { isActive: false }),
  ]
  assert.deepEqual(ids(pickHeroProducts(unusable, [...unusable, product('ok', 'd')], 4)), ['ok'])
})
