import path from 'path'

import createIgnorer from './createIgnorer.js'
import createMatcher from './createMatcher.js'
import isSupportedExtension from './isSupportedExtension.js'
import processFiles from './processFiles.js'
import scms from './scms/index.js'
import { PrettyQuickOptions } from './types.js'
import { filterAsync, withFileContext } from './utils.js'

export = async function prettyQuick(
  currentDirectory: string,
  {
    config,
    since,
    staged,
    pattern,
    restage = true,
    branch,
    bail,
    check,
    ignorePath,
    triggerFullCheck,
    verbose,
    onFoundSinceRevision,
    onFoundChangedFiles,
    onPartiallyStagedFile,
    onExamineFile,
    onCheckFile,
    onWriteFile,
    onStageFiles,
    resolveConfig = true,
  }: Partial<PrettyQuickOptions> = {},
) {
  const scm = scms(currentDirectory)
  if (!scm) {
    throw new Error('Unable to detect a source control manager.')
  }
  const directory = scm.rootDirectory

  const revision =
    since || (await scm.getSinceRevision(directory, { staged, branch }))

  onFoundSinceRevision?.(scm.name, revision)

  const rootIgnorer = await createIgnorer(directory, ignorePath)
  const cwdIgnorer =
    currentDirectory === directory
      ? () => true
      : await createIgnorer(currentDirectory, ignorePath, directory)

  const patternMatcher = createMatcher(pattern)

  const isFileSupportedExtension = withFileContext(
    isSupportedExtension(resolveConfig),
  )

  const unfilteredChangedFiles = await scm.getChangedFiles(
    directory,
    revision,
    staged,
  )
  // A change to one of these files (a lockfile, the prettier config) means
  // files that did not change can now format differently, so the whole
  // repository is checked instead of only the diff.
  const hasTriggerFullCheck =
    (typeof triggerFullCheck === 'string' && triggerFullCheck.length > 0) ||
    (Array.isArray(triggerFullCheck) && triggerFullCheck.length > 0)
  const triggersFullCheck = hasTriggerFullCheck
    ? createMatcher(triggerFullCheck)
    : () => false
  // The name matches too, so `pnpm-lock.yaml` catches that file in any directory.
  const changedFileTriggersFullCheck = (file: string) =>
    triggersFullCheck(file) || triggersFullCheck(path.basename(file))
  const changedFiles = await filterAsync(
    (hasTriggerFullCheck &&
    unfilteredChangedFiles.some(changedFileTriggersFullCheck)
      ? await scm.getTrackedFiles(directory)
      : unfilteredChangedFiles
    )
      .filter(patternMatcher)
      .filter(rootIgnorer)
      .filter(cwdIgnorer),
    isFileSupportedExtension,
  )

  const unfilteredStagedFiles = await scm.getUnstagedChangedFiles(directory)
  const unstagedFiles = staged
    ? await filterAsync(
        unfilteredStagedFiles
          .filter(patternMatcher)
          .filter(rootIgnorer)
          .filter(cwdIgnorer),
        isFileSupportedExtension,
      )
    : []

  const wasFullyStaged = (file: string) => !unstagedFiles.includes(file)

  onFoundChangedFiles?.(changedFiles)

  const failReasons = new Set<string>()

  const filesToStage: string[] = []
  await processFiles(directory, changedFiles, {
    check,
    config,
    onWriteFile: async (file: string) => {
      await onWriteFile?.(file)
      if (bail) {
        failReasons.add('BAIL_ON_WRITE')
      }
      if (staged && restage) {
        if (wasFullyStaged(file)) {
          filesToStage.push(file)
        } else {
          onPartiallyStagedFile?.(file)
          failReasons.add('PARTIALLY_STAGED_FILE')
        }
      }
    },
    onCheckFile: (file: string, isFormatted: boolean) => {
      onCheckFile?.(file, isFormatted)
      if (!isFormatted) {
        failReasons.add('CHECK_FAILED')
      }
    },
    onExamineFile: verbose ? onExamineFile : undefined,
  })

  if (filesToStage.length > 0) {
    try {
      await onStageFiles?.(filesToStage)
      await scm.stageFiles(directory, filesToStage)
    } catch {
      failReasons.add('STAGE_FAILED')
    }
  }

  return {
    success: failReasons.size === 0,
    errors: [...failReasons],
  }
}
