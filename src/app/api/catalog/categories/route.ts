import { getCategories } from '@/lib/server/catalog'
import { catalogError } from '../_respond'

/** Every category, by name: `{ categories }`. */
export async function GET() {
  try {
    return Response.json({ categories: await getCategories() })
  } catch (error) {
    return catalogError(error)
  }
}
