import mock from 'mock-fs'
import { format, resolveConfig } from 'prettier'

import processFiles from 'pretty-quick/processFiles'

afterEach(() => mock.restore())

test('includes the path of the file Prettier could not format', async () => {
  mock({ 'broken.js': 'const =' })
  const error = new SyntaxError('Unexpected token')
  ;(format as jest.Mock).mockRejectedValueOnce(error)

  await expect(processFiles('.', ['broken.js'])).rejects.toMatchObject({
    message: 'broken.js: Unexpected token',
    cause: error,
  })
})

test('identifies the input when config resolution fails', async () => {
  const error = new Error('Invalid config')
  ;(resolveConfig as jest.Mock).mockRejectedValueOnce(error)

  await expect(processFiles('.', ['src/file.js'])).rejects.toMatchObject({
    message: 'src/file.js: Invalid config',
    cause: error,
  })
})

test('preserves a thrown value without a string representation', async () => {
  const reason: unknown = Object.create(null)
  ;(resolveConfig as jest.Mock).mockRejectedValueOnce(reason)

  const result = processFiles('.', ['broken.js'])
  await expect(result).rejects.toThrow('broken.js: Unknown error')
  await expect(result).rejects.toHaveProperty('cause', reason)
})

test('keeps file context for an error with a symbol message', async () => {
  const error = Object.defineProperty(new Error('config'), 'message', {
    value: Symbol('config'),
  })
  ;(resolveConfig as jest.Mock).mockRejectedValueOnce(error)

  const result = processFiles('.', ['config.js'])
  await expect(result).rejects.toThrow('config.js: Symbol(config)')
  await expect(result).rejects.toHaveProperty('cause', error)
})
