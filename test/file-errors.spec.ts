import { createFixture } from 'fs-fixture'
import type { FsFixture } from 'fs-fixture'
import { format, resolveConfig } from 'prettier'

import processFiles from 'pretty-quick/processFiles'

let fixture: FsFixture

beforeEach(async () => {
  fixture = await createFixture({
    'broken.js': 'const =',
    'config.js': 'export default {}',
    'src/file.js': 'export const file = 1',
  })
})

afterEach(async () => {
  await fixture.rm()
})

test('includes the path of the file Prettier could not format', async () => {
  const error = new SyntaxError('Unexpected token')
  jest.mocked(format).mockRejectedValueOnce(error)

  await expect(processFiles(fixture.path, ['broken.js'])).rejects.toMatchObject(
    {
      message: 'broken.js: Unexpected token',
      cause: error,
    },
  )
})

test('identifies the input when config resolution fails', async () => {
  const error = new Error('Invalid config')
  jest.mocked(resolveConfig).mockRejectedValueOnce(error)

  await expect(
    processFiles(fixture.path, ['src/file.js']),
  ).rejects.toMatchObject({
    message: 'src/file.js: Invalid config',
    cause: error,
  })
})

test('preserves a thrown value without a string representation', async () => {
  const reason: unknown = Object.create(null)
  jest.mocked(resolveConfig).mockRejectedValueOnce(reason)

  const result = processFiles(fixture.path, ['broken.js'])
  await expect(result).rejects.toThrow('broken.js: Unknown error')
  await expect(result).rejects.toHaveProperty('cause', reason)
})

test('keeps file context for an error with a symbol message', async () => {
  const error = Object.defineProperty(new Error('config'), 'message', {
    value: Symbol('config'),
  })
  jest.mocked(resolveConfig).mockRejectedValueOnce(error)

  const result = processFiles(fixture.path, ['config.js'])
  await expect(result).rejects.toThrow('config.js: Symbol(config)')
  await expect(result).rejects.toHaveProperty('cause', error)
})
