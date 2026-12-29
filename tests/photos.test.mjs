import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import ts from 'typescript'

const BUCKET = 'shop.firebasestorage.app'
const env = { NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: BUCKET }

function load(file, imports = {}, fetch) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const exports = {}
  const require = name => {
    if (!(name in imports)) throw new Error(`${file} imports ${name}, which the test does not stub`)
    return imports[name]
  }
  new Function('exports', 'require', 'process', 'fetch', 'console', compiled)(
    exports, require, { env }, fetch, { ...console, error() {} })
  return exports
}

const photos = load('lib/photos.ts')
const firebaseUrl = (object, bucket = BUCKET) =>
  `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(object)}?alt=media&token=abc`

test('store photos are requested from our own domain, never from Google', () => {
  assert.equal(photos.photoUrl(firebaseUrl('products/p1/17-a.jpg'), 640), '/img/640/products/p1/17-a.jpg')
  assert.equal(photos.photoUrl(firebaseUrl('categories/c1/17-a.png'), 384), '/img/384/categories/c1/17-a.png')
})

test('anything that is not a photo of this store is left alone', () => {
  for (const src of [
    '/logo.webp',
    'https://images.unsplash.com/photo-1',
    firebaseUrl('users/u1/avatar'),
    firebaseUrl('products/p1/a.jpg', 'another-bucket'),
    'https://firebasestorage.googleapis.com/v0/b/' + BUCKET + '/o/%E0%A4%A',
    'blob:http://localhost/1',
  ]) assert.equal(photos.photoUrl(src, 640), src)
})

test('file names with spaces, accents and symbols survive the round trip', () => {
  for (const name of ['17-foto ñ (1).jpg', '17-100% real.jpg', '17-a#b?c&d+e.jpg', '17-a%20b.jpg']) {
    const object = 'products/p1/' + name
    assert.deepEqual(photos.parsePhotoPath(photos.photoUrl(firebaseUrl(object), 1080)), { width: 1080, object })
  }
})

test('the route only accepts its own widths and folders', () => {
  for (const path of [
    '/img/641/products/p1/a.jpg',
    '/img/0640/products/p1/a.jpg',
    '/img/640/users/u1/avatar',
    '/img/640/products/a.jpg',
    '/img/640/products/p1/x/a.jpg',
    '/img/640/products/p1/x%2Fa.jpg',
    '/img/640/products/..%2Fusers/a.jpg',
    '/img/640/products/p1/',
    '/img/640/products/p1/%E0%A4%A',
  ]) assert.equal(photos.parsePhotoPath(path), null, path)
})

test('each browser gets the lightest format it understands', () => {
  assert.equal(photos.photoFormat('image/avif,image/webp,*/*'), 'avif')
  assert.equal(photos.photoFormat('image/webp,*/*'), 'webp')
  assert.equal(photos.photoFormat('image/png,*/*'), 'jpeg')
  assert.equal(photos.photoFormat(null), 'jpeg')
})

const original = await sharp({ create: { width: 896, height: 1120, channels: 3, background: '#c08' } }).jpeg().toBuffer()

function route(fetch) {
  return load('app/img/[width]/[...path]/route.ts', {
    'next/cache': { unstable_cache: fn => fn },
    sharp: { __esModule: true, default: sharp },
    '@/lib/photos': photos,
  }, fetch)
}
const ask = (path, accept = 'image/avif,image/webp,*/*') =>
  new Request('https://shop.test' + path, { headers: { accept } })

test('a photo is resized, converted and cached for a year', async () => {
  const asked = []
  const { GET } = route(async url => { asked.push(String(url)); return new Response(original) })
  for (const [accept, type, format] of [
    ['image/avif,image/webp', 'image/avif', 'heif'],
    ['image/webp', 'image/webp', 'webp'],
    ['*/*', 'image/jpeg', 'jpeg'],
  ]) {
    const response = await GET(ask('/img/640/products/p1/a%20b.jpg', accept))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), type)
    assert.match(response.headers.get('cache-control'), /public.*s-maxage=31536000.*immutable/)
    assert.equal(response.headers.get('vary'), 'Accept')
    const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata()
    assert.deepEqual([meta.format, meta.width, meta.height], [format, 640, 800])
  }
  assert.equal(asked[0], `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/products%2Fp1%2Fa%20b.jpg?alt=media`)
})

test('small photos are never enlarged', async () => {
  const { GET } = route(async () => new Response(original))
  const response = await GET(ask('/img/1080/products/p1/a.jpg'))
  assert.equal((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width, 896)
})

test('failures are never cached, so a photo recovers on the next visit', async () => {
  const cases = [
    [async () => new Response('', { status: 404 }), 404],
    [async () => new Response('', { status: 503 }), 502],
    [async () => { throw new Error('timeout') }, 502],
    [async () => new Response('not an image'), 502],
  ]
  for (const [fetch, status] of cases) {
    const response = await route(fetch).GET(ask('/img/640/products/p1/a.jpg'))
    assert.equal(response.status, status)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
})

test('invalid addresses never reach Firebase', async () => {
  const { GET } = route(async () => assert.fail('must not fetch'))
  const response = await GET(ask('/img/999/products/p1/a.jpg'))
  assert.equal(response.status, 404)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})
