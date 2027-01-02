import { createFixture } from 'fs-fixture'
import type { FsFixture } from 'fs-fixture'

import prettyQuick from 'pretty-quick'

jest.mock('tinyexec')

let fixture: FsFixture

afterEach(async () => {
  await fixture.rm()
})

test('throws an error when no vcs is found', async () => {
  fixture = await createFixture({
    'root/README.md': '',
  })

  await expect(() => prettyQuick(fixture.getPath('root'))).rejects.toThrow(
    'Unable to detect a source control manager.',
  )
})
