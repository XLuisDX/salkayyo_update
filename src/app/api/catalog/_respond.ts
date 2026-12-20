/** JSON error for the public catalog routes; never leaks the underlying error. */
export function catalogError(error: unknown) {
  console.error('Catalog request failed', error)
  return Response.json({ error: 'The catalog is temporarily unavailable' }, { status: 502 })
}

export const notFound = () => Response.json({ error: 'Not found' }, { status: 404 })
export const badRequest = () => Response.json({ error: 'Invalid request' }, { status: 400 })
