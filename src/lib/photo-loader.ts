'use client'

import { photoUrl } from '@/lib/photos'

/** next/image loader for the whole app (see images.loaderFile in next.config.ts). */
export default function photoLoader({ src, width }: { src: string; width: number }): string {
  return photoUrl(src, width)
}
