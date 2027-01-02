import prettyQuick from 'pretty-quick'

jest.mock('tinyexec')
// Keep SCM detection independent of where TMPDIR points.
jest.mock('pretty-quick/scms/git', () => ({ detect: () => null }))
jest.mock('pretty-quick/scms/hg', () => ({ detect: () => null }))

test('throws an error when no vcs is found', async () => {
  await expect(() => prettyQuick('root')).rejects.toThrow(
    'Unable to detect a source control manager.',
  )
})
