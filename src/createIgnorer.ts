/* eslint-disable unicorn-x/filename-case */

import fs from 'fs/promises'
import path from 'path'

import { tryFile } from '@pkgr/core'
import ignore from 'ignore'

export default async function createIgnorer(
  directory: string,
  filename: string[] | string = '.prettierignore',
  rootDirectory = directory,
) {
  const filenames = Array.isArray(filename) ? filename : [filename]
  const filters: Array<(filepath: string) => boolean> = []

  for (const name of filenames) {
    const file = path.join(directory, name)

    if (tryFile(file)) {
      const filter = ignore()
        .add(await fs.readFile(file, 'utf8'))
        .createFilter()
      filters.push(filter)
    }
  }

  if (filters.length === 0) {
    return () => true
  }

  // SCM paths start at the repository root. Anchored rules in a nested
  // ignore file need the path relative to its working directory.
  const prefix = path.relative(rootDirectory, directory) + path.sep

  // Each ignore file is matched on its own, as Prettier does: a negation in one
  // file cannot re-include a path ignored by another file.
  return (filepath: string) => {
    const normalized = path.normalize(filepath)
    const relative = normalized.startsWith(prefix)
      ? normalized.slice(prefix.length)
      : normalized
    return filters.every(filter => filter(relative))
  }
}
