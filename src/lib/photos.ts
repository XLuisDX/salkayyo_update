/**
 * Product and category photos live in Firebase Storage but are served, resized,
 * from our own /img route: the browser never needs to reach Google (blocked
 * from some countries, e.g. Cuba) and Vercel's image quota isn't spent.
 */

/** The only widths the route produces; next.config.ts builds srcset from them. */
export const PHOTO_WIDTHS = [384, 640, 1080] as const

const FOLDERS = ['products', 'categories']
const STORAGE_PREFIX = `https://firebasestorage.googleapis.com/v0/b/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/o/`

export type PhotoFormat = 'avif' | 'webp' | 'jpeg'

/** `products/<id>/<file>` or `categories/<id>/<file>`, and nothing else. */
function isPhotoObject(segments: string[]): boolean {
  return segments.length === 3 && FOLDERS.includes(segments[0]) &&
    segments.every((segment) => segment !== '' && !segment.includes('/'))
}

function decode(value: string): string | null {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

/** Our address for a photo stored in Firebase; any other image is returned as is. */
export function photoUrl(src: string, width: number): string {
  if (!src.startsWith(STORAGE_PREFIX)) return src
  const segments = decode(src.slice(STORAGE_PREFIX.length).split('?')[0])?.split('/')
  if (!segments || !isPhotoObject(segments)) return src
  return `/img/${width}/${segments.map(encodeURIComponent).join('/')}`
}

/** Reads back an address made by photoUrl(); null if it isn't a valid one. */
export function parsePhotoPath(pathname: string): { width: number; object: string } | null {
  const [root, prefix, widthText, ...rest] = pathname.split('/')
  const width = PHOTO_WIDTHS.find((allowed) => String(allowed) === widthText)
  if (root !== '' || prefix !== 'img' || !width) return null
  const segments = rest.map(decode)
  if (!segments.every((segment) => segment !== null) || !isPhotoObject(segments)) return null
  return { width, object: segments.join('/') }
}

/** Where the server reads the original from (photos are public in storage.rules). */
export function originalPhotoUrl(object: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(object)}?alt=media`
}

/** The lightest format the browser says it can show; old ones fall back to JPEG. */
export function photoFormat(accept: string | null): PhotoFormat {
  if (accept?.includes('image/avif')) return 'avif'
  if (accept?.includes('image/webp')) return 'webp'
  return 'jpeg'
}
