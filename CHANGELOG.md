# pretty-quick

## 5.0.0-next.4

### Major Changes

- feat!: use async and batch stage commands

- refactor!: bump `@pkgr/core` and `tinyexec`, drop `tslib`

### Minor Changes

- feat: support multiple `--ignore-path` flags

- [#223](https://github.com/prettier/pretty-quick/pull/223) [`4dc1c48`](https://github.com/prettier/pretty-quick/commit/4dc1c48fae70a2bad230bf5bc686feec52ff5654) Thanks [@renovate](https://github.com/apps/renovate)! - chore: require Node.js >= 18 and update dependencies and tooling

### Patch Changes

- fix: tinyexec v1 is esm only, use 0.x instead temporarily

- Use the locally available Git `init.defaultBranch` before falling back to `master`.

- Include the file name in formatting errors and keep the CLI error output concise.

- fix: match anchored working-directory ignore rules against paths relative to that directory

## 5.0.0-next.3

### Minor Changes

- [#230](https://github.com/prettier/pretty-quick/pull/230) [`4d943b8`](https://github.com/prettier/pretty-quick/commit/4d943b851f468abae24cdac02116cd88b2be7c13) Thanks [@DerekGang](https://github.com/DerekGang)! - feat: support multiple `--ignore-path` flags

### Patch Changes

- [#231](https://github.com/prettier/pretty-quick/pull/231) [`f547ef3`](https://github.com/prettier/pretty-quick/commit/f547ef32fb6733671d61a340f88903d6f0a52b5e) Thanks [@Bynlk](https://github.com/Bynlk)! - Use the locally available Git `init.defaultBranch` before falling back to `master`.

- [#232](https://github.com/prettier/pretty-quick/pull/232) [`6187649`](https://github.com/prettier/pretty-quick/commit/61876495271e8c878ac34c79cf273521d026eadc) Thanks [@Bynlk](https://github.com/Bynlk)! - Include the file name in formatting errors and keep the CLI error output concise.

- [#235](https://github.com/prettier/pretty-quick/pull/235) [`32e894a`](https://github.com/prettier/pretty-quick/commit/32e894aea17b1280ca9212de554b6819798e89da) Thanks [@luojisama](https://github.com/luojisama)! - fix: match anchored working-directory ignore rules against paths relative to that directory

## 5.0.0-next.2

### Major Changes

- [#218](https://github.com/prettier/pretty-quick/pull/218) [`62df46d`](https://github.com/prettier/pretty-quick/commit/62df46d184502820a07e7afa43c1b8b7cbab5057) Thanks [@JounQin](https://github.com/JounQin)! - refactor!: bump `@pkgr/core` and `tinyexec`, drop `tslib`

## 5.0.0-next.1

### Patch Changes

- [#216](https://github.com/prettier/pretty-quick/pull/216) [`71ca04e`](https://github.com/prettier/pretty-quick/commit/71ca04ed36aa9da06c333d308f91b64521b761f5) Thanks [@JounQin](https://github.com/JounQin)! - fix: tinyexec v1 is esm only, use 0.x instead temporarily

## 5.0.0-next.0

### Major Changes

- [#208](https://github.com/prettier/pretty-quick/pull/208) [`3ae6b72`](https://github.com/prettier/pretty-quick/commit/3ae6b721e68e599f20bfb4afefaacceaf4071310) Thanks [@JounQin](https://github.com/JounQin)! - feat!: use async and batch stage commands

## 4.2.0

### Minor Changes

- [#206](https://github.com/prettier/pretty-quick/pull/206) [`f52440e`](https://github.com/prettier/pretty-quick/commit/f52440e233d9a258d48d73d68493c5d2ed8028d3) Thanks [@JounQin](https://github.com/JounQin)! - chore(deps): cleanup dependencies by migrating `find-up` to `findUp` from [`@pkgr/core`](https://github.com/un-ts/pkgr/tree/master/packages/core)

## 4.1.1

### Patch Changes

- [#200](https://github.com/prettier/pretty-quick/pull/200) [`40b2e55`](https://github.com/prettier/pretty-quick/commit/40b2e55aa45c036d3f1650e2862e1ca0bc186469) Thanks [@ConradHughes](https://github.com/ConradHughes)! - fix: directory symlink handling - close #196

## 4.1.0

### Minor Changes

- [#195](https://github.com/prettier/pretty-quick/pull/195) [`dcf5da4`](https://github.com/prettier/pretty-quick/commit/dcf5da46ce517547077f5b2d9b0519e6676361d7) Thanks [@pralkarz](https://github.com/pralkarz)! - feat: replace `execa` with `tinyexec`

- [#198](https://github.com/prettier/pretty-quick/pull/198) [`76c5371`](https://github.com/prettier/pretty-quick/commit/76c5371adbf7956e9514592020759c9cdb16945f) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump upgradable deps without breaking changes

## 4.0.0

### Major Changes

- [#182](https://github.com/prettier/pretty-quick/pull/182) [`f1cacb2`](https://github.com/prettier/pretty-quick/commit/f1cacb21c3a69cb50c34b716f59db4d746849c60) Thanks [@JounQin](https://github.com/JounQin)! - feat!: support prettier v3

## 3.3.1

### Patch Changes

- [#185](https://github.com/prettier/pretty-quick/pull/185) [`ca4d269`](https://github.com/prettier/pretty-quick/commit/ca4d269328fa6cbca651060f9af5a7e48c3abc02) Thanks [@JounQin](https://github.com/JounQin)! - fix: remove unexpected .tsbuildinfo file

## 3.3.0

### Minor Changes

- [#180](https://github.com/prettier/pretty-quick/pull/180) [`93924ab`](https://github.com/prettier/pretty-quick/commit/93924ab962ea94cc21f0ea6464a01b9f65543eb6) Thanks [@SukkaW](https://github.com/SukkaW)! - refactor: replace `chalk` and `multimatch` with their lightweight and performant alternatives

### Patch Changes

- [#183](https://github.com/prettier/pretty-quick/pull/183) [`71aab56`](https://github.com/prettier/pretty-quick/commit/71aab568495773cb3b9a683b79e6f20294ed585a) Thanks [@JounQin](https://github.com/JounQin)! - fix: more robust computation of git directory

## 3.2.1

### Patch Changes

- [#178](https://github.com/prettier/pretty-quick/pull/178) [`1929cc9`](https://github.com/prettier/pretty-quick/commit/1929cc96fe0210c6fc44015c996ccd9c7eabd7fc) Thanks [@JounQin](https://github.com/JounQin)! - fix: add tslib as dependency

## 3.2.0

### Minor Changes

- [#175](https://github.com/prettier/pretty-quick/pull/175) [`4f5a345`](https://github.com/prettier/pretty-quick/commit/4f5a345f932a33c99da54f38dfbf78f2b23ae773) Thanks [@JounQin](https://github.com/JounQin)! - feat: migrate code base to TypeScript

## 3.1.4

### Patch Changes

- [#172](https://github.com/prettier/pretty-quick/pull/172) [`49acad2`](https://github.com/prettier/pretty-quick/commit/49acad2abcf327a892eee0cef5d96ec94788414a) Thanks [@JounQin](https://github.com/JounQin)! - fix: incorrect prettier peer version
