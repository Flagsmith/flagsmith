type QueryRequest<T> = {
  unwrap: () => Promise<T>
  unsubscribe: () => void
}

// Reads a query once. It stays subscribed until the read settles: RTK drops
// an entry nothing subscribes to as soon as one of its tags is invalidated,
// and unwrap then resolves to undefined.
export const readQuery = async <T>(request: QueryRequest<T>): Promise<T> => {
  try {
    return await request.unwrap()
  } finally {
    request.unsubscribe()
  }
}
