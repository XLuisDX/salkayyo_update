import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/pagination.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const pagination = {}
new Function('exports', compiled.outputText)(pagination)
const { pageItems, parsePage, totalPages } = pagination

test('small page counts list every page', () => {
  assert.deepEqual(pageItems(1, 1), [1])
  assert.deepEqual(pageItems(1, 0), [1])
  assert.deepEqual(pageItems(2, 5), [1, 2, 3, 4, 5])
})

test('gaps of two or more pages collapse to an ellipsis', () => {
  assert.deepEqual(pageItems(1, 10), [1, 2, 'ellipsis', 10])
  assert.deepEqual(pageItems(5, 10), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10])
  assert.deepEqual(pageItems(10, 10), [1, 'ellipsis', 9, 10])
})

test('a single hidden page is shown instead of an ellipsis', () => {
  assert.deepEqual(pageItems(4, 10), [1, 2, 3, 4, 5, 'ellipsis', 10])
  assert.deepEqual(pageItems(7, 10), [1, 'ellipsis', 6, 7, 8, 9, 10])
})

test('out-of-range current pages are clamped', () => {
  assert.deepEqual(pageItems(99, 4), [1, 2, 3, 4])
  assert.deepEqual(pageItems(-3, 10), [1, 2, 'ellipsis', 10])
})

test('page query values fall back to page 1 when invalid', () => {
  assert.equal(parsePage('3'), 3)
  for (const value of [null, undefined, '', '0', '-2', 'abc', '2.5', '1e3']) {
    assert.equal(parsePage(value), 1, String(value))
  }
})

test('total pages never drops below one', () => {
  assert.equal(totalPages(0, 12), 1)
  assert.equal(totalPages(12, 12), 1)
  assert.equal(totalPages(13, 12), 2)
})
