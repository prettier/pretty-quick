export const filterAsync = async <T>(
  items: T[],
  predicate: (item: T) => Promise<boolean>,
) => {
  const boolItems = await Promise.all(items.map(predicate))
  return items.filter((_, i) => boolItems[i])
}

export const isError = (error: unknown): error is Error =>
  typeof Error.isError === 'function'
    ? Error.isError(error)
    : error instanceof Error

export const getErrorDetail = (error: unknown) => {
  try {
    return String(isError(error) ? error.message : error)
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
      throw Object.assign(new Error(`${file}: ${getErrorDetail(error)}`), {
        cause: error,
      })
    }
  }
