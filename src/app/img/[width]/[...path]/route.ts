import { unstable_cache } from 'next/cache'
import sharp from 'sharp'
import { originalPhotoUrl, parsePhotoPath, photoFormat, type PhotoFormat } from '@/lib/photos'

const ONE_YEAR = 31536000
const FETCH_TIMEOUT_MS = 10_000

class PhotoNotFound extends Error {}

/**
 * The resized photo as base64. Kept in Next's data cache, which outlives
 * deployments (the CDN cache doesn't), so each photo is read from Firebase and
 * converted once. File names are unique per upload, so it never goes stale.
 * Errors are thrown, and therefore never cached.
 */
const resizedPhoto = unstable_cache(
  async (object: string, width: number, format: PhotoFormat): Promise<string> => {
    const response = await fetch(originalPhotoUrl(object), {
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (response.status === 404) throw new PhotoNotFound(object)
    if (!response.ok) throw new Error(`Firebase Storage answered ${response.status} for ${object}`)

    const image = sharp(Buffer.from(await response.arrayBuffer()))
      .rotate() // applies the phone's orientation before the metadata is dropped
      .resize({ width, withoutEnlargement: true })
    if (format === 'avif') image.avif({ quality: 55, effort: 3 })
    else if (format === 'webp') image.webp({ quality: 75 })
    else image.flatten({ background: '#ffffff' }).jpeg({ quality: 75, mozjpeg: true })
    return (await image.toBuffer()).toString('base64')
  },
  ['store-photo'],
  { revalidate: false }
)

const failure = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** GET /img/<width>/products|categories/<id>/<file> */
export async function GET(request: Request) {
  const photo = parsePhotoPath(new URL(request.url).pathname)
  if (!photo) return failure(404)

  const format = photoFormat(request.headers.get('accept'))
  try {
    const body = Buffer.from(await resizedPhoto(photo.object, photo.width, format), 'base64')
    return new Response(body, {
      headers: {
        'Content-Type': `image/${format}`,
        'Cache-Control': `public, max-age=${ONE_YEAR}, s-maxage=${ONE_YEAR}, immutable`,
        Vary: 'Accept',
      },
    })
  } catch (error) {
    if (error instanceof PhotoNotFound) return failure(404)
    console.error('Could not serve a store photo', error)
    return failure(502)
  }
}
