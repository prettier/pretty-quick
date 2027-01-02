import { exec } from 'tinyexec'

import { getSinceRevision } from 'pretty-quick/scms/git'

jest.mock('tinyexec')

const git = jest.mocked(exec)

beforeEach(() => {
  git
    .mockReset()
    .mockResolvedValue({ stdout: 'abc123\n', stderr: '', exitCode: 0 })
})

test('uses the configured default branch when it exists locally', async () => {
  git.mockResolvedValueOnce({ stdout: 'trunk\n', stderr: '', exitCode: 0 })
  await getSinceRevision('.', {})
  expect(git.mock.calls.map(([, args]) => args)).toContainEqual([
    'merge-base',
    'HEAD',
    'refs/heads/trunk',
  ])
})

test.each(['\n', '\r\n'])(
  'preserves non-breaking spaces in branch names before %j',
  async eol => {
    const branch = '\u00A0trunk\u00A0'
    git.mockResolvedValueOnce({
      stdout: branch + eol,
      stderr: '',
      exitCode: 0,
    })
    await getSinceRevision('.', {})
    expect(git.mock.calls.map(([, args]) => args)).toContainEqual([
      'merge-base',
      'HEAD',
      `refs/heads/${branch}`,
    ])
  },
)

test('falls back to master when the configured branch is absent', async () => {
  git
    .mockResolvedValueOnce({ stdout: 'trunk\n', stderr: '', exitCode: 0 })
    .mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 1 })
  await getSinceRevision('.', {})
  expect(git.mock.calls.map(([, args]) => args)).toContainEqual([
    'merge-base',
    'HEAD',
    'master',
  ])
})

test('falls back to master without init.defaultBranch', async () => {
  git.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 1 })
  await getSinceRevision('.', {})
  expect(git.mock.calls.map(([, args]) => args)).toContainEqual([
    'merge-base',
    'HEAD',
    'master',
  ])
})

test('explicit branches and staged changes skip default detection', async () => {
  await getSinceRevision('.', { branch: 'release' })
  await getSinceRevision('.', { staged: true })
  expect(git.mock.calls.map(([, args]) => args)).toEqual([
    ['merge-base', 'HEAD', 'release'],
    ['rev-parse', '--short', 'abc123'],
    ['rev-parse', '--short', 'HEAD'],
  ])
})
