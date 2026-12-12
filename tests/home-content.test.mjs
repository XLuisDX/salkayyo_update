import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)

function load(file, imports) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'require', 'module', compiled)(loaded.exports, name => imports[name] ?? require(name), loaded)
  return loaded.exports
}

const es = require('../src/messages/es.json')
const en = require('../src/messages/en.json')
const schema = load('lib/home-content.ts', {})
const content = load('lib/home-content-defaults.ts', {
  '@/lib/home-content': schema,
  '@/messages/es.json': es,
  '@/messages/en.json': en,
})

test('with nothing stored, every text is the current translation', () => {
  const home = content.resolveHomeContent(null, 'es')
  assert.equal(home.heroBadge, es.hero.badge)
  assert.equal(home.heroTitle2, es.hero.title2)
  assert.equal(home.categoriesTitle, es.categories.title)
  assert.equal(home.featuredTitle, es.products.featured)
  assert.equal(home.newsletterDisclaimer, es.newsletter.disclaimer)
  assert.equal(home.stat1Label, es.hero.stats.products)
  assert.equal(home.stat1Value, '500+')
  assert.equal(content.resolveHomeContent(undefined, 'en').heroBadge, en.hero.badge)
  for (const key of [...schema.HOME_TEXT_KEYS, ...schema.HOME_STAT_KEYS]) {
    assert.equal(typeof home[key], 'string', key)
    assert.ok(home[key].length > 0, key)
  }
})

test('stored texts override per language, and blanks fall back to the default', () => {
  const stored = {
    texts: {
      es: { heroBadge: 'Colección 2027', heroTitle1: '   ', featuredTitle: ' Lo más nuevo ' },
      en: { heroBadge: 'Collection 2027' },
    },
    stats: { stat1Value: '1000+', stat2Value: '' },
    updatedAt: 'whenever',
  }
  const esHome = content.resolveHomeContent(stored, 'es')
  assert.equal(esHome.heroBadge, 'Colección 2027')
  assert.equal(esHome.heroTitle1, es.hero.title1)
  assert.equal(esHome.featuredTitle, 'Lo más nuevo')
  assert.equal(esHome.stat1Value, '1000+')
  assert.equal(esHome.stat2Value, '24h')
  const enHome = content.resolveHomeContent(stored, 'en')
  assert.equal(enHome.heroBadge, 'Collection 2027')
  assert.equal(enHome.featuredTitle, en.products.featured)
  assert.equal(enHome.stat1Value, '1000+')
})

test('an unknown locale uses Spanish, and malformed stored values are ignored', () => {
  const home = content.resolveHomeContent({ texts: { es: { heroBadge: 42 } }, stats: 'nope' }, 'fr')
  assert.equal(home.heroBadge, es.hero.badge)
  assert.equal(home.stat1Value, '500+')
})

test('the admin payload accepts known fields only and trims and drops blanks', () => {
  const parsed = schema.parseHomeContentInput({
    texts: { es: { heroBadge: '  Nuevo  ', heroTitle1: '' }, en: {} },
    stats: { stat3Value: ' 10K+ ' },
  })
  assert.deepEqual(parsed, { texts: { es: { heroBadge: 'Nuevo' }, en: {} }, stats: { stat3Value: '10K+' } })
  assert.equal(schema.parseHomeContentInput({ texts: { es: { notAField: 'x' }, en: {} }, stats: {} }), null)
  assert.equal(schema.parseHomeContentInput({ texts: { fr: {} }, stats: {} }), null)
  assert.equal(schema.parseHomeContentInput({ texts: { es: { heroBadge: 'x'.repeat(501) }, en: {} }, stats: {} }), null)
  assert.equal(schema.parseHomeContentInput({ texts: { es: {}, en: {} }, stats: { stat1Value: 'x'.repeat(21) } }), null)
  assert.equal(schema.parseHomeContentInput(null), null)
})
