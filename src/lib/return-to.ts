/** Pages a form may send the buyer back to after saving (never an arbitrary URL). */
const RETURN_PATHS = ['/checkout'] as const

export type ReturnPath = (typeof RETURN_PATHS)[number]

/** The `returnTo` query value if it's an allowed in-app page, otherwise null. */
export function safeReturnTo(value: unknown): ReturnPath | null {
  return (RETURN_PATHS as readonly unknown[]).includes(value) ? (value as ReturnPath) : null
}
