'use client'

import { useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { pageItems } from '@/lib/pagination'
import { cn } from '@/lib/utils'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  disabled?: boolean
  className?: string
}

export function Pagination({ page, totalPages, onPageChange, disabled, className }: PaginationProps) {
  const t = useTranslations('common')
  if (totalPages <= 1) return null

  return (
    <nav aria-label={t('pagination')} className={cn('flex items-center justify-center gap-1', className)}>
      <Button
        variant="ghost"
        size="sm"
        className="gap-1 px-2 sm:px-3"
        disabled={disabled || page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft />
        <span className="hidden sm:inline">{t('previous')}</span>
      </Button>

      {pageItems(page, totalPages).map((item, index) =>
        item === 'ellipsis' ? (
          <span key={`ellipsis-${index}`} aria-hidden className="w-9 text-center text-muted-foreground">
            …
          </span>
        ) : (
          <Button
            key={item}
            variant={item === page ? 'default' : 'ghost'}
            size="sm"
            className="w-9 px-0 tabular-nums"
            aria-label={t('goToPage', { page: item })}
            aria-current={item === page ? 'page' : undefined}
            disabled={disabled}
            onClick={() => item !== page && onPageChange(item)}
          >
            {item}
          </Button>
        )
      )}

      <Button
        variant="ghost"
        size="sm"
        className="gap-1 px-2 sm:px-3"
        disabled={disabled || page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        <span className="hidden sm:inline">{t('next')}</span>
        <ChevronRight />
      </Button>
    </nav>
  )
}
