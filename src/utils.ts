export const filterAsync = async <T>(
  items: T[],
  predicate: (item: T) => Promise<boolean>,
) => {
  const boolItems = await Promise.all(items.map(predicate))
  return items.filter((_, i) => boolItems[i])
}

const isError =
  typeof Error.isError === 'function'
    ? // eslint-disable-next-line @typescript-eslint/unbound-method
      Error.isError
    : (error: unknown): error is Error => error instanceof Error

const getErrorDetail = (error: unknown) => {
  try {
    return isError(error) ? error.message : String(error)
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
