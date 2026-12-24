/** An address picked from the Google suggestions, with the ID of that exact place. */
export interface PickedPlace {
  address: string
  placeId?: string
}

/**
 * One end of a trip, as the Distance Matrix takes it. Sends the picked place's ID,
 * because Google can match address text to the same street in another city (6411
 * Nelson Ave, Burnaby came back as West Vancouver). Falls back to the text when
 * there is no pick, or the address has been changed since.
 */
export function routePoint(address: string, picked?: PickedPlace | null): string | { placeId: string } {
  return picked?.placeId && picked.address === address ? { placeId: picked.placeId } : address
}
