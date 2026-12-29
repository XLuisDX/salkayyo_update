import Image from 'next/image'
import { cn } from '@/lib/utils'

interface ProductWatermarkProps {
  /** Size and offset, e.g. "bottom-1.5 right-1.5 w-[22%] max-w-[88px]". */
  className?: string
  /** Rendered width for next/image; match the max width in className. */
  size: number
}

/**
 * Small Salkayyo logo watermark for the bottom-right corner of a product photo.
 * Place it inside the photo's `relative` container, outside any element that
 * zooms or animates, so it stays put.
 */
export function ProductWatermark({ className, size }: ProductWatermarkProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none select-none absolute aspect-square opacity-75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]',
        className
      )}
    >
      <Image src="/logo.webp" unoptimized alt="" fill sizes={`${size}px`} className="object-contain" />
    </div>
  )
}
