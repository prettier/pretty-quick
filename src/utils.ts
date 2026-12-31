export const filterAsync = async <T>(
  items: T[],
  predicate: (item: T) => Promise<boolean>,
) => {
  const boolItems = await Promise.all(items.map(predicate))
  return items.filter((_, i) => boolItems[i])
}

const getErrorDetail = (error: unknown) => {
  try {
    return String(error instanceof Error ? error.message : error)
  } catch {
    return 'Unknown error'
  }
}

export const withFileContext =
  <T>(operation: (file: string) => Promise<T>) =>
  async (file: string) => {
    try {
      return await operation(file)
    } catch (error) {
      const detail = getErrorDetail(error)
      throw Object.assign(new Error(`${file}: ${detail}`), { cause: error })
    }
  }
