import path from 'path'

import { findUp } from '@pkgr/core'
import { Output, exec } from 'tinyexec'

export const name = 'git'

class PrettyQuickGitBranchError extends Error {
  override name = 'PrettyQuickGitBranchError'
}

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

export const getSinceRevision = async (
  directory: string,
  { staged, branch }: { staged?: boolean; branch?: string },
) => {
  try {
    let revision = 'HEAD'
    if (!staged) {
      if (
        branch !== undefined &&
        (typeof branch !== 'string' || !branch.trim())
      ) {
        throw new PrettyQuickGitBranchError(
          '--branch requires exactly one non-empty Git ref.',
        )
      }

      const revisionOutput = await runGit(directory, [
        'merge-base',
        'HEAD',
        branch ?? 'master',
      ])
      revision = revisionOutput.stdout.trim()
      if (branch !== undefined && !revision) {
        throw new PrettyQuickGitBranchError(
          'Cannot find a Git merge base with ' +
            JSON.stringify(branch) +
            '. Make sure the branch and its history are available locally.',
        )
      }
    }

    const revParseOutput = await runGit(directory, [
      'rev-parse',
      '--short',
      revision,
    ])
    return revParseOutput.stdout.trim()
  } catch (err) {
    const error = err as Error
    if (error instanceof PrettyQuickGitBranchError) {
      throw error
    }
    if (
      /HEAD/.test(error.message) ||
      (staged && /Needed a single revision/.test(error.message))
    ) {
      return null
    }
    throw error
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
    await runGit(directory, ['add', ...batchedFiles])
  }
}
