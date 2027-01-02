import fs from 'node:fs'

import { createFixture } from 'fs-fixture'
import type { FileTree, FsFixture } from 'fs-fixture'
import * as tinyexec from 'tinyexec'

import prettyQuick from 'pretty-quick'

jest.mock('tinyexec')
// Ignore any Git repository that may contain the fixture's temp directory.
jest.mock('pretty-quick/scms/git', () => ({ detect: () => null }))

let fixture: FsFixture

const mockHgRoot = async (additionalFiles?: FileTree) => {
  fixture = await createFixture({
    '.hg': {},
    ...additionalFiles,
  })
}

const mockHgFs = async (additionalFiles?: FileTree) => {
  fixture = await createFixture({
    '.hg': {},
    'foo.js': 'foo()',
    'bar.md': '# foo',
    ...additionalFiles,
  })

  // Mocks return partial outputs, which Jest's loose Mock type accepts.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const execSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
  execSpy.mockImplementation((command: string, args: string[]) => {
    if (command !== 'hg') {
      throw new Error(`unexpected command: ${command}`)
    }
    switch (args[0]) {
      case 'status': {
        return { stdout: './foo.js\n./bar.md\n' }
      }
      case 'diff': {
        return { stdout: './foo.js\n./bar.md\n' }
      }
      case 'add': {
        return { stdout: '' }
      }
      case 'log': {
        return { stdout: '' }
      }
      default: {
        throw new Error(`unexpected arg0: ${args[0]}`)
      }
    }
  })
}

afterEach(async () => {
  await fixture.rm()
  jest.clearAllMocks()
})

describe('with hg', () => {
  test('calls `hg debugancestor`', async () => {
    await mockHgRoot()
    await prettyQuick(fixture.path)
    expect(tinyexec.exec).toHaveBeenCalledWith(
      'hg',
      ['debugancestor', 'tip', 'default'],
      {
        nodeOptions: { cwd: fixture.path },
      },
    )
  })

  test('calls `hg debugancestor` with root hg directory', async () => {
    await mockHgRoot({
      'other-dir': {},
    })
    await prettyQuick(fixture.getPath('other-dir'))
    expect(tinyexec.exec).toHaveBeenCalledWith(
      'hg',
      ['debugancestor', 'tip', 'default'],
      {
        nodeOptions: { cwd: fixture.path },
      },
    )
  })

  test('calls `hg status` with revision', async () => {
    await mockHgRoot()
    await prettyQuick(fixture.path, { since: 'banana' })
    expect(tinyexec.exec).toHaveBeenCalledWith(
      'hg',
      ['status', '-n', '-a', '-m', '--rev', 'banana'],
      { nodeOptions: { cwd: fixture.path } },
    )
  })

  test('calls onFoundSinceRevision with return value from `hg debugancestor`', async () => {
    const onFoundSinceRevision = jest.fn()

    await mockHgRoot()

    // Mocks return partial outputs, which Jest's loose Mock type accepts.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const execSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
    execSpy.mockImplementation(() => ({ stdout: 'banana' }))

    await prettyQuick(fixture.path, { onFoundSinceRevision })

    expect(onFoundSinceRevision).toHaveBeenCalledWith('hg', 'banana')
  })

  test('calls onFoundChangedFiles with changed files', async () => {
    const onFoundChangedFiles = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, { since: 'banana', onFoundChangedFiles })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./foo.js', './bar.md'])
  })

  test('calls onWriteFile with changed files', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, { since: 'banana', onWriteFile })
    expect(onWriteFile).toHaveBeenCalledWith('./foo.js')
    expect(onWriteFile).toHaveBeenCalledWith('./bar.md')
  })

  test('calls onWriteFile with changed files for the given pattern', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, {
      pattern: '*.md',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for the given globstar pattern', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, {
      pattern: '**/*.md',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for the given extglob pattern', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, {
      pattern: '*.*(md|foo|bar)',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('writes formatted files to disk', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, { since: 'banana', onWriteFile })
    expect(fs.readFileSync(fixture.getPath('foo.js'), 'utf8')).toEqual(
      'formatted:foo()',
    )
    expect(fs.readFileSync(fixture.getPath('bar.md'), 'utf8')).toEqual(
      'formatted:# foo',
    )
  })

  test('succeeds if a file was changed and bail is not set', async () => {
    await mockHgFs()
    const result = await prettyQuick(fixture.path, { since: 'banana' })
    expect(result).toEqual({ errors: [], success: true })
  })

  test('fails if a file was changed and bail is set to true', async () => {
    await mockHgFs()

    const result = await prettyQuick(fixture.path, {
      since: 'banana',
      bail: true,
    })

    expect(result).toEqual({ errors: ['BAIL_ON_WRITE'], success: false })
  })

  test('calls onWriteFile with changed files for an array of globstar patterns', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, {
      pattern: ['**/*.foo', '**/*.md', '**/*.bar'],
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('without --staged does NOT stage changed files', async () => {
    await mockHgFs()
    await prettyQuick(fixture.path, { since: 'banana' })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('hg', ['add', './foo.js'], {
      nodeOptions: { cwd: fixture.path },
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('hg', ['add', './bar.md'], {
      nodeOptions: { cwd: fixture.path },
    })
  })

  test('with --verbose calls onExamineFile', async () => {
    const onExamineFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, {
      since: 'banana',
      verbose: true,
      onExamineFile,
    })
    expect(onExamineFile).toHaveBeenCalledWith('./foo.js')
    expect(onExamineFile).toHaveBeenCalledWith('./bar.md')
  })

  test('without --verbose does NOT call onExamineFile', async () => {
    const onExamineFile = jest.fn()
    await mockHgFs()
    await prettyQuick(fixture.path, { since: 'banana', onExamineFile })
    expect(onExamineFile).not.toHaveBeenCalledWith('./foo.js')
    expect(onExamineFile).not.toHaveBeenCalledWith('./bar.md')
  })

  test('ignore files matching patterns from the repositories root .prettierignore', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs({
      '.prettierignore': '*.md',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('ignore files matching patterns from the working directories .prettierignore', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs({
      'sub-directory/.prettierignore': '*.md',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('with --ignore-path to ignore files matching patterns from the repositories root .ignorePath', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs({
      '.ignorePath': '*.md',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onWriteFile,
      ignorePath: '/.ignorePath',
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('with --ignore-path to ignore files matching patterns from the working directories .ignorePath', async () => {
    const onWriteFile = jest.fn()
    await mockHgFs({
      'sub-directory/.ignorePath': '*.md',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onWriteFile,
      ignorePath: '/.ignorePath',
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })
})
