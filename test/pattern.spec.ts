import { createFixture } from 'fs-fixture'
import type { FsFixture } from 'fs-fixture'
import * as tinyexec from 'tinyexec'

import prettyQuick from 'pretty-quick'

let fixture: FsFixture

afterEach(async () => {
  await fixture.rm()
  jest.clearAllMocks()
})

describe('match pattern', () => {
  it('issue #73 #125 - regex grouping (round pattern)', async () => {
    const onFoundChangedFiles = jest.fn()

    fixture = await createFixture({
      '.git': {},
      'src/apps/hello/foo.js': "export const foo = 'foo'",
      'src/libs/hello/bar.js': "export const bar = 'bar'",
      'src/tools/hello/baz.js': "export const baz = 'baz'",
      'src/should-not-be-included/hello/zoo.js': "export const zoo = 'zoo'",
    })
    const files = [
      'src/apps/hello/foo.js',
      'src/libs/hello/bar.js',
      'src/tools/hello/baz.js',
      'src/should-not-be-included/hello/zoo.js',
    ]

    // Mocks return partial outputs, which Jest's loose Mock type accepts.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const execSpy = jest.spyOn(tinyexec, 'exec') as jest.Mock
    execSpy.mockImplementation((_command: string, args: string[]) => {
      switch (args[0]) {
        case 'ls-files': {
          return { stdout: '' }
        }
        case 'diff': {
          return args[2] === '--cached'
            ? { stdout: '' }
            : {
                stdout: files.join('\n'),
              }
        }
        default: {
          throw new Error(`unexpected arg0: ${args[0]}`)
        }
      }
    })

    await prettyQuick(fixture.path, {
      pattern: '**/(apps|libs|tools)/**/*',
      since: 'fox', // This is required to prevent `scm.getSinceRevision` call
      onFoundChangedFiles,
    })

    expect(onFoundChangedFiles).toHaveBeenCalledWith([
      files[0],
      files[1],
      files[2],
    ])
  })
})
