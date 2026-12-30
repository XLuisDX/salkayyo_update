import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)

function load(file, imports = {}) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText
  const exports = {}
  new Function('exports', 'require', compiled)(exports, name => imports[name] ?? require(name))
  return exports
}

test('the newsletter welcome email links to each of the store\'s social profiles', async () => {
  const social = load('lib/social.ts')
  const { NewsletterWelcomeEmail } = load('emails/templates/NewsletterWelcomeEmail.tsx', {
    '@/lib/social': social,
    '../components': {
      ...load('emails/components/EmailBase.tsx'),
      ...load('emails/components/EmailButton.tsx'),
    },
  })
  const { render } = require('@react-email/render')
  const html = await render(NewsletterWelcomeEmail({
    email: 'ana@example.test', unsubscribeLink: 'https://shop.test/unsubscribe?token=1', appUrl: 'https://shop.test',
  }))
  assert.deepEqual(social.SOCIAL_PROFILES.map(profile => profile.name), ['Facebook', 'Instagram', 'TikTok'])
  for (const { name, href } of social.SOCIAL_PROFILES) {
    assert.match(html, new RegExp(`<a[^>]*href="${href.replace(/[.?]/g, '\\$&')}"[^>]*>(<[^>]+>)*${name}<`), name)
  }
  assert.doesNotMatch(html, /Twitter/)
  assert.match(html, /href="https:\/\/shop\.test\/unsubscribe\?token=1"/)
})
