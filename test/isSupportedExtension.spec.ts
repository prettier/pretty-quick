import { createFixture } from 'fs-fixture'
import type { FsFixture } from 'fs-fixture'
import { getFileInfo } from 'prettier'

import isSupportedExtension from 'pretty-quick/isSupportedExtension'

let fixture: FsFixture

beforeEach(async () => {
  fixture = await createFixture({
    'banana.js': 'banana()',
    'banana.txt': 'yellow',
    'bsym.js': api => api.symlink('banana.js'),
    'bsym.txt': api => api.symlink('banana.js'), // Yes extensions don't match
    dsym: api => api.symlink('subdir'),
    subdir: {},
  })
})

afterEach(async () => {
  await fixture.rm()
  jest.clearAllMocks()
})

test('return true when file with supported extension passed in', async () => {
  const file = fixture.getPath('banana.js')
  expect(await isSupportedExtension(true)(file)).toEqual(true)
  expect(getFileInfo).toHaveBeenCalledWith(file, {
    file,
    resolveConfig: true,
  })
})

test('return false when file with not supported extension passed in', async () => {
  const file = fixture.getPath('banana.txt')
  expect(await isSupportedExtension(true)(file)).toEqual(false)
  expect(getFileInfo).toHaveBeenCalledWith(file, {
    file,
    resolveConfig: true,
  })
})

test('do not resolve config when false passed', async () => {
  const file = fixture.getPath('banana.txt')
  expect(await isSupportedExtension(false)(file)).toEqual(false)
  expect(getFileInfo).toHaveBeenCalledWith(file, {
    file,
    resolveConfig: false,
  })
})

test('return true when file symlink with supported extension passed in', async () => {
  const file = fixture.getPath('bsym.js')
  expect(await isSupportedExtension(true)(file)).toEqual(true)
  expect(getFileInfo).toHaveBeenCalledWith(file, {
    file,
    resolveConfig: true,
  })
})

test('return false when file symlink with unsupported extension passed in', async () => {
  const file = fixture.getPath('bsym.txt')
  expect(await isSupportedExtension(true)(file)).toEqual(false)
  expect(getFileInfo).toHaveBeenCalledWith(file, {
    file,
    resolveConfig: true,
  })
})

test('return false when directory symlink passed in', async () => {
  expect(await isSupportedExtension(true)(fixture.getPath('dsym'))).toEqual(
    false,
  )
  expect(getFileInfo).not.toHaveBeenCalled()
})
