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
const reviews = load('lib/reviews.ts', { '@/lib/utils': utils })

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

test('review ids and rating averages', () => {
  assert.equal(reviews.reviewId('p1', 'u1'), 'p1_u1')
  assert.equal(reviews.ratingAverage(13, 3), 4.3)
  assert.equal(reviews.ratingAverage(0, 0), 0)
  assert.equal(reviews.ratingAverage(5, 1), 5)
})
