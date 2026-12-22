/**
 * Categories whose claims must say what the expense was for: Meals and Gift.
 * The claim form and the rejected-claim form both ask for it.
 */
export function requiresDescription(categoryName?: string | null): boolean {
  const name = (categoryName || '').toLowerCase()
  return name.includes('meal') || name === 'gift'
}
