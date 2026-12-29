import Image from 'next/image'

const METHODS = [
  { id: 'visa', name: 'Visa' },
  { id: 'mastercard', name: 'Mastercard' },
  { id: 'paypal', name: 'PayPal' },
  { id: 'zelle', name: 'Zelle' },
  { id: 'tropipay', name: 'TropiPay' },
  { id: 'bizum', name: 'Bizum' },
] as const

export function PaymentMethods({ label }: { label: string }) {
  return (
    <ul aria-label={label} className="flex flex-wrap items-center justify-center gap-2">
      {METHODS.map((method) => (
        <li key={method.id}>
          <Image
            src={`/payment-methods/${method.id}.svg`}
            unoptimized
            alt={method.name}
            title={method.name}
            width={48}
            height={32}
            className="h-8 w-12"
          />
        </li>
      ))}
    </ul>
  )
}
