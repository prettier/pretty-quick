export const filterAsync = async <T>(
  items: T[],
  predicate: (item: T) => Promise<boolean>,
) => {
  const boolItems = await Promise.all(items.map(predicate))
  return items.filter((_, i) => boolItems[i])
}

export const withFileContext =
  <T>(operation: (file: string) => Promise<T>) =>
  async (file: string) => {
    try {
      return await operation(file)
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause)
      throw Object.assign(new Error(`${file}: ${detail}`), { cause })
    }
  }
