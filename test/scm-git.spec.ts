import fs from 'fs'

import mock from 'mock-fs'
import type FileSystem from 'mock-fs/lib/filesystem'
import * as tinyexec from 'tinyexec'

import prettyQuick from 'pretty-quick'

const gitOutput = (stdout = ''): tinyexec.Output => ({
  stdout,
  stderr: '',
  exitCode: 0,
})

const mockGitFs = (
  additionalUnstaged = '',
  additionalFiles?: FileSystem.DirectoryItems,
) => {
  mock({
    '/.git': {},
    '/raz.js': 'raz()',
    '/foo.js': 'foo()',
    '/bar.md': '# foo',
    ...additionalFiles,
  })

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
          : { stdout: './foo.js\n' + './bar.md\n' + additionalUnstaged }
      }
      case 'add': {
        return { stdout: '' }
      }
      default: {
        throw new Error(`unexpected arg0: ${args[0]}`)
      }
    }
  })
}

afterEach(() => {
  mock.restore()
  jest.clearAllMocks()
})

describe('with git', () => {
  test('calls `git merge-base`', async () => {
    mock({
      '/.git': {},
    })

    await prettyQuick('root')

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['merge-base', 'HEAD', 'master'],
      { nodeOptions: { cwd: '/' } },
    )
  })

  test('calls `git merge-base` with root git directory', async () => {
    mock({
      '/.git': {},
      '/other-dir': {},
    })

    await prettyQuick('/other-dir')

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['merge-base', 'HEAD', 'master'],
      {
        nodeOptions: { cwd: '/' },
      },
    )
  })

  test('rejects an explicit Git ref that has no merge base', async () => {
    mock({ '/.git': {} })
    const branch = 'missing-HEAD-base'
    const onFoundSinceRevision = jest.fn()
    const exec = jest.spyOn(tinyexec, 'exec')
    exec.mockResolvedValue({
      stdout: '',
      stderr: 'fatal: Not a valid object name missing-HEAD-base',
      exitCode: 128,
    })

    await expect(
      prettyQuick('root', { branch, onFoundSinceRevision }),
    ).rejects.toMatchObject({
      name: 'PrettyQuickGitBranchError',
      message:
        'Cannot find a Git merge base with "missing-HEAD-base". Make sure the branch and its history are available locally.',
    })
    expect(onFoundSinceRevision).not.toHaveBeenCalled()
    expect(exec).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['empty', ''],
    ['whitespace only', '   '],
    ['non-string', true],
    ['repeated', ['master', 'main']],
  ])(
    'rejects a %s explicit branch before running Git',
    async (_label, value) => {
      mock({ '/.git': {} })
      const exec = jest.spyOn(tinyexec, 'exec')

      await expect(
        prettyQuick('root', { branch: value as string }),
      ).rejects.toThrow('--branch requires exactly one non-empty Git ref.')
      expect(exec).not.toHaveBeenCalled()
    },
  )

  test.each([{ since: 'HEAD' }, { staged: true }])(
    'does not validate an unused explicit branch with %o',
    async options => {
      mock({ '/.git': {} })
      const exec = jest.spyOn(tinyexec, 'exec')
      exec.mockResolvedValue(gitOutput())

      await expect(
        prettyQuick('root', { ...options, branch: '' }),
      ).resolves.toEqual({ success: true, errors: [] })
      expect(
        exec.mock.calls.every(([, args]) => args?.[0] !== 'merge-base'),
      ).toBe(true)
    },
  )

  test.each(['true', '123'])('accepts the literal Git ref %s', async branch => {
    mock({ '/.git': {} })
    const exec = jest.spyOn(tinyexec, 'exec')
    exec
      .mockResolvedValueOnce(gitOutput('0123abcd'))
      .mockResolvedValueOnce(gitOutput('0123abcd'))
      .mockResolvedValue(gitOutput())

    await expect(prettyQuick('root', { branch })).resolves.toEqual({
      success: true,
      errors: [],
    })
    expect(exec.mock.calls[0]?.[1]).toEqual(['merge-base', 'HEAD', branch])
  })

  test('with --staged does NOT call `git merge-base`', async () => {
    mock({
      '/.git': {},
    })

    await prettyQuick('root')

    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', [
      'merge-base',
      'HEAD',
      'master',
    ])
  })

  test('with --staged calls diff without revision', async () => {
    mock({
      '/.git': {},
    })

    await prettyQuick('root', { since: 'banana', staged: true })

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['diff', '--name-only', '--diff-filter=ACMRTUB'],
      { nodeOptions: { cwd: '/' } },
    )
  })

  test('calls `git diff --name-only` with revision', async () => {
    mock({
      '/.git': {},
    })

    await prettyQuick('root', { since: 'banana' })

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['diff', '--name-only', '--diff-filter=ACMRTUB', 'banana'],
      { nodeOptions: { cwd: '/' } },
    )
  })

  test('calls `git ls-files`', async () => {
    mock({
      '/.git': {},
    })

    await prettyQuick('root', { since: 'banana' })

    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['ls-files', '--others', '--exclude-standard'],
      { nodeOptions: { cwd: '/' } },
    )
  })

  test('calls onFoundSinceRevision with return value from `git merge-base`', async () => {
    const onFoundSinceRevision = jest.fn()

    mock({
      '/.git': {},
    })

    const xSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
    xSpy.mockImplementation(() => ({ stdout: 'banana' }))

    await prettyQuick('root', { onFoundSinceRevision })

    expect(onFoundSinceRevision).toHaveBeenCalledWith('git', 'banana')
  })

  test('calls onFoundChangedFiles with changed files', async () => {
    const onFoundChangedFiles = jest.fn()
    mockGitFs()
    await prettyQuick('root', { since: 'banana', onFoundChangedFiles })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./foo.js', './bar.md'])
  })

  test('calls onWriteFile with changed files', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', { since: 'banana', onWriteFile })
    expect(onWriteFile).toHaveBeenCalledWith('./foo.js')
    expect(onWriteFile).toHaveBeenCalledWith('./bar.md')
    expect(onWriteFile.mock.calls.length).toBe(2)
  })

  test('calls onWriteFile with changed files for the given pattern', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', { pattern: '*.md', since: 'banana', onWriteFile })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for the given globstar pattern', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', {
      pattern: '**/*.md',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for the given extglob pattern', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', {
      pattern: '*.*(md|foo|bar)',
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('calls onWriteFile with changed files for an array of globstar patterns', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', {
      pattern: ['**/*.foo', '**/*.md', '**/*.bar'],
      since: 'banana',
      onWriteFile,
    })
    expect(onWriteFile.mock.calls).toEqual([['./bar.md']])
  })

  test('writes formatted files to disk', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', { since: 'banana', onWriteFile })
    expect(fs.readFileSync('/foo.js', 'utf8')).toEqual('formatted:foo()')
    expect(fs.readFileSync('/bar.md', 'utf8')).toEqual('formatted:# foo')
  })

  test('succeeds if a file was changed and bail is not set', async () => {
    mockGitFs()
    const result = await prettyQuick('root', { since: 'banana' })
    expect(result).toEqual({ errors: [], success: true })
  })

  test('fails if a file was changed and bail is set to true', async () => {
    mockGitFs()
    const result = await prettyQuick('root', { since: 'banana', bail: true })
    expect(result).toEqual({ errors: ['BAIL_ON_WRITE'], success: false })
  })

  test('with --staged stages fully-staged files', async () => {
    mockGitFs()
    await prettyQuick('root', { since: 'banana', staged: true })
    expect(tinyexec.exec).toHaveBeenCalledWith('git', ['add', './raz.js'], {
      nodeOptions: { cwd: '/' },
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './foo.js'], {
      nodeOptions: { cwd: '/' },
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './bar.md'], {
      nodeOptions: { cwd: '/' },
    })
  })

  test('with --staged AND --no-restage does not re-stage any files', async () => {
    mockGitFs()
    await prettyQuick('root', { since: 'banana', staged: true, restage: false })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './raz.js'], {
      cwd: '/',
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './foo.js'], {
      cwd: '/',
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './bar.md'], {
      cwd: '/',
    })
  })

  test('with --staged does not stage previously partially staged files AND aborts commit', async () => {
    const additionalUnstaged = './raz.js\n' // raz.js is partly staged and partly not staged
    mockGitFs(additionalUnstaged)
    await prettyQuick('root', { since: 'banana', staged: true })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './raz.js'], {
      cwd: '/',
    })
  })

  test('with --staged returns false', async () => {
    const additionalUnstaged = './raz.js\n' // raz.js is partly staged and partly not staged
    mockGitFs(additionalUnstaged)
    const result = await prettyQuick('root', { since: 'banana', staged: true })
    expect(result).toEqual({
      errors: ['PARTIALLY_STAGED_FILE'],
      success: false,
    })
  })

  test('without --staged does NOT stage changed files', async () => {
    mockGitFs()
    await prettyQuick('root', { since: 'banana' })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './foo.js'], {
      cwd: '/',
    })
    expect(tinyexec.exec).not.toHaveBeenCalledWith('git', ['add', './bar.md'], {
      cwd: '/',
    })
  })

  test('with --verbose calls onExamineFile', async () => {
    const onExamineFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', { since: 'banana', verbose: true, onExamineFile })
    expect(onExamineFile).toHaveBeenCalledWith('./foo.js')
    expect(onExamineFile).toHaveBeenCalledWith('./bar.md')
  })

  test('without --verbose does NOT call onExamineFile', async () => {
    const onExamineFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', { since: 'banana', onExamineFile })
    expect(onExamineFile).not.toHaveBeenCalledWith('./foo.js')
    expect(onExamineFile).not.toHaveBeenCalledWith('./bar.md')
  })

  test('ignore files matching patterns from the repositories root .prettierignore', async () => {
    const onWriteFile = jest.fn()
    mockGitFs('', {
      '/.prettierignore': '*.md',
    })
    await prettyQuick('/sub-directory/', { since: 'banana', onWriteFile })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('ignore files matching patterns from the working directories .prettierignore', async () => {
    const onWriteFile = jest.fn()
    mockGitFs('', {
      '/sub-directory/.prettierignore': '*.md',
    })
    await prettyQuick('/sub-directory/', { since: 'banana', onWriteFile })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('with --ignore-path to ignore files matching patterns from the repositories root .ignorePath', async () => {
    const onWriteFile = jest.fn()
    mockGitFs('', {
      '/.ignorePath': '*.md',
    })
    await prettyQuick('/sub-directory/', {
      since: 'banana',
      onWriteFile,
      ignorePath: '/.ignorePath',
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('with --ignore-path to ignore files matching patterns from the working directories .ignorePath', async () => {
    const onWriteFile = jest.fn()
    mockGitFs('', {
      '/sub-directory/.ignorePath': '*.md',
    })
    await prettyQuick('/sub-directory/', {
      since: 'banana',
      onWriteFile,
      ignorePath: '/.ignorePath',
    })
    expect(onWriteFile.mock.calls).toEqual([['./foo.js']])
  })

  test('with --ignore-path array combines patterns from multiple files in the repositories root', async () => {
    const onFoundChangedFiles = jest.fn()
    mockGitFs('./keep.js\n', {
      '/.ignoreA': '*.md',
      '/.ignoreB': 'foo.js',
      '/keep.js': 'keep()',
    })
    await prettyQuick('/sub-directory/', {
      since: 'banana',
      onFoundChangedFiles,
      ignorePath: ['/.ignoreA', '/.ignoreB', '/.missingIgnore'],
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./keep.js'])
  })

  test('with --ignore-path array combines patterns from multiple files in the working directory', async () => {
    const onFoundChangedFiles = jest.fn()
    mockGitFs('./keep.js\n', {
      '/sub-directory/.ignoreA': '*.md',
      '/sub-directory/.ignoreB': 'foo.js',
      '/keep.js': 'keep()',
    })
    await prettyQuick('/sub-directory/', {
      since: 'banana',
      onFoundChangedFiles,
      ignorePath: ['/.ignoreA', '/.ignoreB'],
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./keep.js'])
  })

  test('with --ignore-path array keeps negations local to each file', async () => {
    const onFoundChangedFiles = jest.fn()
    mockGitFs('./keep.js\n', {
      '/.ignoreA': '*.md\nfoo.js',
      '/.ignoreB': '!foo.js',
      '/keep.js': 'keep()',
    })
    await prettyQuick('/sub-directory/', {
      since: 'banana',
      onFoundChangedFiles,
      ignorePath: ['/.ignoreA', '/.ignoreB'],
    })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./keep.js'])
  })
})
