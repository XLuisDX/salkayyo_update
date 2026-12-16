// Route parameters can contain URL escapes, while Firestore stores plain text.
export function decodeCategorySlug(slug: string): string {
  try {
    return decodeURIComponent(slug)
  } catch {
    // A literal percent sign may already be decoded.
    return slug
  }
}
