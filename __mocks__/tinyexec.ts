export const exec = jest.fn().mockReturnValue({
  stdout: '',
  stderr: '',
  kill: () => undefined,
})
