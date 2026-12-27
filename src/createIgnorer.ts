/* eslint-disable unicorn-x/filename-case */

import fs from 'fs/promises'
import path from 'path'

import { tryFile } from '@pkgr/core'
import ignore from 'ignore'

export default async function createIgnorer(
  directory: string,
  filename: string[] | string = '.prettierignore',
) {
  const filenames = Array.isArray(filename) ? filename : [filename]
  const patterns: string[] = []

  for (const name of filenames) {
    const file = path.join(directory, name)

    if (tryFile(file)) {
      patterns.push(await fs.readFile(file, 'utf8'))
    }
  }

  if (patterns.length === 0) {
    return () => true
  }

  const filter = ignore().add(patterns.join('\n')).createFilter()
  return (filepath: string) => filter(path.join(filepath))
}
