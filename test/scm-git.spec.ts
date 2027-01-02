import fs from 'node:fs'
import path from 'node:path'

import { createFixture } from 'fs-fixture'
import type { FileTree, FsFixture } from 'fs-fixture'
import * as tinyexec from 'tinyexec'

import prettyQuick from 'pretty-quick'

let fixture: FsFixture

const mockGitRoot = async (additionalFiles?: FileTree) => {
  fixture = await createFixture({
    '.git': {},
    ...additionalFiles,
  })
  return fixture
}

const mockGitFs = async (
  additionalUnstaged = '',
  additionalFiles?: FileTree,
) => {
  fixture = await createFixture({
    '.git': {},
    'raz.js': 'raz()',
    'foo.js': 'foo()',
    'bar.md': '# foo',
    ...additionalFiles,
  })

  // Mocks return partial outputs, which Jest's loose Mock type accepts.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const xSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
  xSpy.mockImplementation((command: string, args: string[]) => {
    if (command !== 'git') {
      throw new Error(`unexpected command: ${command}`)
    }
    switch (args[0]) {
      case 'ls-files': {
        return { stdout: '' }
      }
      case 'diff': {
        return args[2] === '--cached'
          ? { stdout: './raz.js\n' }
          : { stdout: `./foo.js\n./bar.md\n${additionalUnstaged}` }
      }
      case 'add': {
        return { stdout: '' }
      }
      default: {
        throw new Error(`unexpected arg0: ${args[0]}`)
      }
    }
  })
  return fixture
}

afterEach(async () => {
  await fixture.rm()
  jest.clearAllMocks()
})

describe('with git', () => {
  test('calls `git merge-base`', async () => {
    await mockGitRoot()

    await prettyQuick(fixture.path)

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['merge-base', 'HEAD', 'master'],
      {
        nodeOptions: { cwd: fixture.path },
      },
    )
  })

  test('calls `git merge-base` with root git directory', async () => {
    await mockGitRoot({
      'other-dir': {},
    })

    await prettyQuick(path.join(fixture.path, 'other-dir'))

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['merge-base', 'HEAD', 'master'],
      {
        nodeOptions: { cwd: fixture.path },
      },
    )
  })

  test('with --staged does NOT call `git merge-base`', async () => {
    await mockGitRoot()

    await prettyQuick(fixture.path)

    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', [
      'merge-base',
      'HEAD',
      'master',
    ])
  })

  test('with --staged calls diff without revision', async () => {
    await mockGitRoot()

    await prettyQuick(fixture.path, { since: 'banana', staged: true })

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['diff', '--name-only', '--diff-filter=ACMRTUB'],
      { nodeOptions: { cwd: fixture.path } },
    )
  })

  test('calls `git diff --name-only` with revision', async () => {
    await mockGitRoot()

    await prettyQuick(fixture.path, { since: 'banana' })

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['diff', '--name-only', '--diff-filter=ACMRTUB', 'banana'],
      { nodeOptions: { cwd: fixture.path } },
    )
  })

  test('calls `git ls-files`', async () => {
    await mockGitRoot()

    await prettyQuick(fixture.path, { since: 'banana' })

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['ls-files', '--others', '--exclude-standard'],
      { nodeOptions: { cwd: fixture.path } },
    )
  })

  test('calls onFoundSinceRevision with return value from `git merge-base`', async () => {
    const onFoundSinceRevision = jest.fn()

    await mockGitRoot()

    // Mocks return partial outputs, which Jest's loose Mock type accepts.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const xSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
    xSpy.mockImplementation(() => ({ stdout: 'banana' }))

    await prettyQuick(fixture.path, { onFoundSinceRevision })

    expect(onFoundSinceRevision).toHaveBeenCalledWith('git', 'banana')
  })

  test('calls onFoundChangedFiles with changed files', async () => {
    const onFoundChangedFiles = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, { since: 'banana', onFoundChangedFiles })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./foo.js', './bar.md'])
  })

  test('calls onWriteFile with changed files', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, { since: 'banana', onWriteFile })
    expect(onWriteFile).toHaveBeenCalledWith('./foo.js')
    expect(onWriteFile).toHaveBeenCalledWith('./bar.md')
    expect(onWriteFile.mock.calls).toHaveLength(2)
  })

  test('calls onWriteFile with changed files for the given pattern', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, {
      pattern: '*.md',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for the given globstar pattern', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, {
      pattern: '**/*.md',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for the given extglob pattern', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, {
      pattern: '*.*(md|foo|bar)',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for an array of globstar patterns', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, {
      pattern: ['**/*.foo', '**/*.md', '**/*.bar'],
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('writes formatted files to disk', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs()
    await prettyQuick(fixture.path, { since: 'banana', onWriteFile })
    expect(fs.readFileSync(fixture.getPath('foo.js'), 'utf8')).toEqual(
      'formatted:foo()',
    )
    expect(fs.readFileSync(fixture.getPath('bar.md'), 'utf8')).toEqual(
      'formatted:# foo',
    )
  })

  test('succeeds if a file was changed and bail is not set', async () => {
    await mockGitFs()
    const result = await prettyQuick(fixture.path, { since: 'banana' })
    expect(result).toEqual({ errors: [], success: true })
  })

  test('fails if a file was changed and bail is set to true', async () => {
    await mockGitFs()
    const result = await prettyQuick(fixture.path, {
      since: 'banana',
      bail: true,
    })
    expect(result).toEqual({ errors: ['BAIL_ON_WRITE'], success: false })
  })

  test('with --staged stages fully-staged files', async () => {
    await mockGitFs()
    await prettyQuick(fixture.path, { since: 'banana', staged: true })
    expect(tinyexec.exec).toHaveBeenCalledWith('git', ['add', './raz.js'], {
      nodeOptions: { cwd: fixture.path },
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './foo.js'], {
      nodeOptions: { cwd: fixture.path },
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './bar.md'], {
      nodeOptions: { cwd: fixture.path },
    })
  })

  test('with --staged AND --no-restage does not re-stage any files', async () => {
    await mockGitFs()
    await prettyQuick(fixture.path, {
      since: 'banana',
      staged: true,
      restage: false,
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './raz.js'], {
      cwd: fixture.path,
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './foo.js'], {
      cwd: fixture.path,
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './bar.md'], {
      cwd: fixture.path,
    })
  })

  test('with --staged does not stage previously partially staged files AND aborts commit', async () => {
    const additionalUnstaged = './raz.js\n' // raz.js is partly staged and partly not staged
    await mockGitFs(additionalUnstaged)
    await prettyQuick(fixture.path, { since: 'banana', staged: true })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './raz.js'], {
      cwd: fixture.path,
    })
  })

  test('with --staged returns false', async () => {
    const additionalUnstaged = './raz.js\n' // raz.js is partly staged and partly not staged
    await mockGitFs(additionalUnstaged)
    const result = await prettyQuick(fixture.path, {
      since: 'banana',
      staged: true,
    })
    expect(result).toEqual({
      errors: ['PARTIALLY_STAGED_FILE'],
      success: false,
    })
  })

  test('without --staged does NOT stage changed files', async () => {
    await mockGitFs()
    await prettyQuick(fixture.path, { since: 'banana' })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './foo.js'], {
      cwd: fixture.path,
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './bar.md'], {
      cwd: fixture.path,
    })
  })

  test('with --verbose calls onExamineFile', async () => {
    const onExamineFile = jest.fn()
    await mockGitFs()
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
    await mockGitFs()
    await prettyQuick(fixture.path, { since: 'banana', onExamineFile })
    expect(onExamineFile).not.toHaveBeenCalledWith('./foo.js')
    expect(onExamineFile).not.toHaveBeenCalledWith('./bar.md')
  })

  test('ignore files matching patterns from the repositories root .prettierignore', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs('', {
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
    await mockGitFs('', {
      'sub-directory/.prettierignore': '*.md',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('matches anchored working-directory rules relative to that directory', async () => {
    const onFoundChangedFiles = jest.fn()
    await mockGitFs('./webapp/index.js\n./webapp/foo/test.js\n', {
      'webapp/.prettierignore': '/*\n!/foo',
      'webapp/index.js': 'index()',
      'webapp/foo/test.js': 'test()',
    })
    await prettyQuick(fixture.getPath('webapp'), {
      since: 'banana',
      onFoundChangedFiles,
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./webapp/foo/test.js'])
  })

  test('with --ignore-path to ignore files matching patterns from the repositories root .ignorePath', async () => {
    const onWriteFile = jest.fn()
    await mockGitFs('', {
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
    await mockGitFs('', {
      'sub-directory/.ignorePath': '*.md',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onWriteFile,
      ignorePath: '/.ignorePath',
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('with --ignore-path array combines patterns from multiple files in the repositories root', async () => {
    const onFoundChangedFiles = jest.fn()
    await mockGitFs('./keep.js\n', {
      '.ignoreA': '*.md',
      '.ignoreB': 'foo.js',
      'keep.js': 'keep()',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onFoundChangedFiles,
      ignorePath: ['/.ignoreA', '/.ignoreB', '/.missingIgnore'],
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./keep.js'])
  })

  test('with --ignore-path array combines patterns from multiple files in the working directory', async () => {
    const onFoundChangedFiles = jest.fn()
    await mockGitFs('./keep.js\n', {
      'sub-directory/.ignoreA': '*.md',
      'sub-directory/.ignoreB': 'foo.js',
      'keep.js': 'keep()',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onFoundChangedFiles,
      ignorePath: ['/.ignoreA', '/.ignoreB'],
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./keep.js'])
  })

  test('with --ignore-path array keeps negations local to each file', async () => {
    const onFoundChangedFiles = jest.fn()
    await mockGitFs('./keep.js\n', {
      '.ignoreA': '*.md\nfoo.js',
      '.ignoreB': '!foo.js',
      'keep.js': 'keep()',
    })
    await prettyQuick(fixture.getPath('sub-directory'), {
      since: 'banana',
      onFoundChangedFiles,
      ignorePath: ['/.ignoreA', '/.ignoreB'],
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./keep.js'])
  })
})
