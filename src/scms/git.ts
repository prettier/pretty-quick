import path from 'node:path'

import { findUp } from '@pkgr/core'
import { Output, exec } from 'tinyexec'

import { isError } from '../utils.js'

export const name = 'git'

export const detect = (directory: string) => {
  const found = findUp({
    entry: path.resolve(directory),
    search: '.git',
    type: ['file', 'directory'],
  })
  return found ? path.dirname(found) : null
}

const runGit = (directory: string, args: string[]) =>
  exec('git', args, {
    nodeOptions: {
      cwd: directory,
    },
  })

const getLines = (tinyexecOutput: Output) => tinyexecOutput.stdout.split('\n')

const getDefaultBranch = async (directory: string) => {
  const config = await runGit(directory, [
    'config',
    '--get',
    'init.defaultBranch',
  ])
  const branch = config.stdout.replace(/\r?\n$/, '')
  if (!branch) {
    return 'master'
  }

  // An existing repository may predate the user's Git configuration.
  const ref = `refs/heads/${branch}`
  const { exitCode } = await runGit(directory, [
    'show-ref',
    '--verify',
    '--quiet',
    ref,
  ])
  return exitCode === 0 ? ref : 'master'
}

export const getSinceRevision = async (
  directory: string,
  { staged, branch }: { staged?: boolean; branch?: string },
) => {
  try {
    let revision = 'HEAD'
    if (!staged) {
      const revisionOutput = await runGit(directory, [
        'merge-base',
        'HEAD',
        branch || (await getDefaultBranch(directory)),
      ])
      revision = revisionOutput.stdout.trim()
    }

    const revParseOutput = await runGit(directory, [
      'rev-parse',
      '--short',
      revision,
    ])
    return revParseOutput.stdout.trim()
  } catch (err) {
    if (
      isError(err) &&
      (/HEAD/.test(err.message) ||
        (staged && /Needed a single revision/.test(err.message)))
    ) {
      return null
    }
    throw err
  }
}

export const getChangedFiles = async (
  directory: string,
  revision: string | null,
  staged?: boolean | undefined,
) =>
  [
    ...getLines(
      await runGit(
        directory,
        [
          'diff',
          '--name-only',
          staged ? '--cached' : null,
          '--diff-filter=ACMRTUB',
          revision,
        ].filter(Boolean),
      ),
    ),
    ...(staged
      ? []
      : getLines(
          await runGit(directory, [
            'ls-files',
            '--others',
            '--exclude-standard',
          ]),
        )),
  ].filter(Boolean)

export const getUnstagedChangedFiles = (directory: string) =>
  getChangedFiles(directory, null, false)

export const stageFiles = async (directory: string, files: string[]) => {
  const maxArguments = 100
  const result = files.reduce<string[][]>((resultArray, file, index) => {
    const chunkIndex = Math.floor(index / maxArguments)

    if (!resultArray[chunkIndex]) {
      resultArray[chunkIndex] = [] // start a new chunk
    }

    resultArray[chunkIndex].push(file)

    return resultArray
  }, [])

  for (const batchedFiles of result) {
    // Staging sequentially avoids conflicting Git index locks.
    // oxlint-disable-next-line no-await-in-loop
    await runGit(directory, ['add', ...batchedFiles])
  }
}
