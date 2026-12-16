import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/catalog.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const catalog = {}
new Function('exports', compiled.outputText)(catalog)
const { catalogText, editableTranslations, matchesCatalog, categorySlug, translationComplete } = catalog

test('legacy products and categories remain readable without inventing translations', () => {
  for (const entry of [{ title: 'Champú' }, { name: 'Champú' }]) {
    assert.equal(catalogText(entry, 'en').name, 'Champú')
    assert.equal(editableTranslations(entry).es.name, 'Champú')
    assert.equal(editableTranslations(entry).en.name, '')
  }
})

test('missing fields fall back independently without filling the editor', () => {
  const translations = editableTranslations()
  translations.en = { name: 'Soap', description: 'For sensitive skin' }
  translations.es.name = 'Jabón'
  const entry = { translations, title: 'Soap' }
  assert.deepEqual(catalogText(entry, 'es'), { name: 'Jabón', description: 'For sensitive skin' })
  assert.equal(catalogText(entry, 'en').name, 'Soap')
  assert.equal(editableTranslations(entry).es.description, '')
  assert.ok(matchesCatalog(entry, 'JABÓN'))
  assert.ok(matchesCatalog(entry, 'sensitive'))
  assert.ok(!matchesCatalog(entry, 'shampoo'))
})

test('products require a description in the same language while category names suffice', () => {
  const copy = { name: 'Soap', description: '  ' }
  assert.equal(translationComplete(copy, true), false)
  assert.equal(translationComplete(copy, false), true)
  assert.equal(translationComplete({ name: ' ', description: 'Soap' }, true), false)
  assert.equal(translationComplete({ name: 'Soap', description: 'Unscented' }, true), true)
})

test('new category links normalize spaces, accents and punctuation', () => {
  assert.equal(categorySlug('Hair care'), 'hair-care')
  assert.equal(categorySlug('  Cosméticos & Perfumería '), 'cosmeticos-perfumeria')
})
