import fs from 'fs'

import mock from 'mock-fs'
import type FileSystem from 'mock-fs/lib/filesystem'
import * as tinyexec from 'tinyexec'

import prettyQuick from 'pretty-quick'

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
          ? { stdout: './raz.js\0' }
          : { stdout: './foo.js\0' + './bar.md\0' + additionalUnstaged }
      }
      case '--literal-pathspecs': {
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
      ['diff', '--name-only', '--diff-filter=ACMRTUB', '-z'],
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
      ['diff', '--name-only', '--diff-filter=ACMRTUB', '-z', 'banana'],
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
      ['ls-files', '--others', '--exclude-standard', '-z'],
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

  describe.each(['unstaged', 'staged', 'untracked'])('%s files', mode => {
    test.each(['中文.js', 'quote"name.js', 'tab\tname.js', 'line\nname.js'])(
      'formats %j without altering its name',
      async file => {
        const onWriteFile = jest.fn()
        mock({ '/.git': {}, ['/' + file]: 'example()' })
        const execSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
        execSpy.mockImplementation((_command: string, args: string[]) => {
          const diffMode = args.includes('--cached') ? 'staged' : 'unstaged'
          const containsFile =
            args[0] === 'ls-files'
              ? mode === 'untracked'
              : args[0] === 'diff' && mode === diffMode
          return { stdout: containsFile ? file + '\0' : '' }
        })

        await prettyQuick('root', {
          since: 'banana',
          staged: mode === 'staged',
          onWriteFile,
        })

        expect(onWriteFile).toHaveBeenCalledWith(file)
        expect(fs.readFileSync('/' + file, 'utf8')).toBe('formatted:example()')
        if (mode === 'staged') {
          expect(tinyexec.exec).toHaveBeenCalledWith(
            'git',
            ['--literal-pathspecs', 'add', '--', file],
            {
              throwOnError: true,
              nodeOptions: { cwd: '/' },
            },
          )
        }
      },
    )
  })

  test('calls onWriteFile with changed files', async () => {
    const onWriteFile = jest.fn()
    mockGitFs()
    await prettyQuick('root', { since: 'banana', onWriteFile })
    expect(onWriteFile).toHaveBeenCalledWith('./foo.js')
    expect(onWriteFile).toHaveBeenCalledWith('./bar.md')
    expect(onWriteFile.mock.calls).toHaveLength(2)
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
    expect(tinyexec.exec).toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './raz.js'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './foo.js'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './bar.md'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
  })

  test('with --staged AND --no-restage does not re-stage any files', async () => {
    mockGitFs()
    await prettyQuick('root', { since: 'banana', staged: true, restage: false })
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './raz.js'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './foo.js'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './bar.md'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
  })

  test('with --staged does not stage previously partially staged files AND aborts commit', async () => {
    const additionalUnstaged = './raz.js\0' // raz.js is partly staged and partly not staged
    mockGitFs(additionalUnstaged)
    await prettyQuick('root', { since: 'banana', staged: true })
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './raz.js'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
  })

  test('with --staged returns false', async () => {
    const additionalUnstaged = './raz.js\0' // raz.js is partly staged and partly not staged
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
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './foo.js'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
    expect(tinyexec.exec).not.toHaveBeenCalledWith(
      'git',
      ['--literal-pathspecs', 'add', '--', './bar.md'],
      {
        throwOnError: true,
        nodeOptions: { cwd: '/' },
      },
    )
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

  test('matches anchored working-directory rules relative to that directory', async () => {
    const onFoundChangedFiles = jest.fn()
    mockGitFs('./webapp/index.js\n./webapp/foo/test.js\n', {
      '/webapp/.prettierignore': '/*\n!/foo',
      '/webapp/index.js': 'index()',
      '/webapp/foo/test.js': 'test()',
    })
    await prettyQuick('/webapp', { since: 'banana', onFoundChangedFiles })
    expect(onFoundChangedFiles).toHaveBeenCalledWith(['./webapp/foo/test.js'])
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
