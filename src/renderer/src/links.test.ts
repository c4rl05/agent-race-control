import { describe, expect, it } from 'vitest'
import {
  buildRows,
  extractMentions,
  isTaskOutput,
  localLabel,
  timeLabel,
  webLabel,
  type LinkRow,
  type Mention
} from './links'

const say = (text: string, kind = 'assistant'): { kind: string; text: string } => ({ kind, text })
const targets = (text: string): string[] => extractMentions([say(text)]).map((m) => m.target)
const one = (text: string): Mention => extractMentions([say(text)])[0]

describe('web links', () => {
  it('finds bare URLs, autolinks and markdown links', () => {
    expect(targets('see https://example.com/a for more')).toEqual(['https://example.com/a'])
    expect(targets('see <https://example.com/a>')).toEqual(['https://example.com/a'])
    expect(targets('see [the docs](https://example.com/a)')).toEqual(['https://example.com/a'])
    expect(targets('run on `http://localhost:5173/`')).toEqual(['http://localhost:5173/'])
  })

  it('leaves sentence punctuation out of a bare URL', () => {
    expect(targets('Go to https://example.com/a.')).toEqual(['https://example.com/a'])
    expect(targets('(see https://example.com/a)')).toEqual(['https://example.com/a'])
    expect(targets('**https://example.com/a**')).toEqual(['https://example.com/a'])
    expect(targets('Try https://example.com/a, then stop')).toEqual(['https://example.com/a'])
  })

  it('keeps a closing bracket the URL opened', () => {
    expect(targets('see https://en.wikipedia.org/wiki/Foo_(bar) now')).toEqual([
      'https://en.wikipedia.org/wiki/Foo_(bar)'
    ])
  })

  it('never treats another scheme as a link', () => {
    expect(targets('[x](javascript:alert(1))')).toEqual([])
    expect(targets('[x](mailto:a@example.com)')).toEqual([])
    expect(targets('`ftp://example.com/a`')).toEqual([])
    expect(targets('chrome://settings/help')).toEqual([])
  })

  it('drops a URL that does not parse', () => {
    expect(targets('https://')).toEqual([])
  })
})

describe('local candidates', () => {
  it('finds paths bare and in backticks', () => {
    expect(targets('The spawn is in src/main/pty.ts today')).toEqual(['src/main/pty.ts'])
    expect(targets('The spawn is in `src/main/pty.ts`.')).toEqual(['src/main/pty.ts'])
    expect(targets(String.raw`Open D:\Projects\app\a.md now`)).toEqual([
      String.raw`D:\Projects\app\a.md`
    ])
    expect(targets('Edit ~/notes.md first')).toEqual(['~/notes.md'])
    expect(targets('Edit ./a/b and ../c/d')).toEqual(['./a/b', '../c/d'])
    expect(targets('Read package.json first')).toEqual(['package.json'])
    expect(targets('all of docs/ today')).toEqual(['docs/'])
  })

  it('keeps spaces only in an absolute path inside backticks', () => {
    expect(targets(String.raw`in ${'`'}C:\Program Files\Git\bin${'`'}`)).toEqual([
      String.raw`C:\Program Files\Git\bin`
    ])
    expect(targets('run `npm run src/a.js` now')).toEqual([])
  })

  it('strips a line suffix', () => {
    expect(targets('`src/a.ts:12`')).toEqual(['src/a.ts'])
    expect(targets('`src/a.ts:12:3`')).toEqual(['src/a.ts'])
    expect(targets('`src/a.ts#L12`')).toEqual(['src/a.ts'])
    expect(targets('`src/a.ts#L12-L20`')).toEqual(['src/a.ts'])
    expect(targets('`src/a.ts(12,3)`')).toEqual(['src/a.ts'])
    expect(targets('see src/a.ts:12, then b.ts:4.')).toEqual(['src/a.ts', 'b.ts'])
  })

  it('reads an @file mention, and a markdown link to a file', () => {
    expect(targets('look at @src/a.ts please')).toEqual(['src/a.ts'])
    expect(targets('[the pty](src/main/pty.ts:185)')).toEqual(['src/main/pty.ts'])
    expect(targets('[a doc](docs/my%20guide.md#install)')).toEqual(['docs/my guide.md'])
    expect(targets('[here](#install)')).toEqual([])
  })

  it('passes file URLs through for main to read', () => {
    expect(targets('file:///C:/a.txt')).toEqual(['file:///C:/a.txt'])
  })

  it('does not bother main with what cannot be a path', () => {
    for (const text of [
      'plain words only',
      'version 0.1.9 on 2026/11/08 at 1/2',
      'set `FOO=bar/baz`',
      'expand `$HOME/x` and `%APPDATA%\\x`',
      'glob `src/**/*.ts`',
      'the --flag/other one',
      'x.123'
    ]) {
      expect(targets(text), text).toEqual([])
    }
  })
})

describe('what is read', () => {
  it('skips code fences, including the files the agent wrote', () => {
    const text = [
      'Before src/a.ts',
      '```ts title="b.ts"',
      "import x from 'src/c.ts'",
      'https://example.com/in-code',
      '```',
      'After src/d.ts'
    ].join('\n')
    expect(targets(text)).toEqual(['src/a.ts', 'src/d.ts'])
  })

  it('a longer fence is only closed by one as long', () => {
    expect(targets(['````', '```', 'src/in.ts', '```', '````', 'src/out.ts'].join('\n'))).toEqual([
      'src/out.ts'
    ])
  })

  it('reads prompts and prose, not compaction summaries', () => {
    const found = extractMentions([
      say('a/one.ts', 'user'),
      say('a/two.ts', 'assistant'),
      say('a/three.ts', 'summary'),
      { kind: 'compact' }
    ])
    expect(found.map((m) => [m.target, m.who])).toEqual([
      ['a/one.ts', 'user'],
      ['a/two.ts', 'assistant']
    ])
  })

  it('a repeated message is read the same both times', () => {
    const found = extractMentions([say('a/one.ts'), say('a/one.ts')])
    expect(found.map((m) => m.target)).toEqual(['a/one.ts', 'a/one.ts'])
  })
})

describe('context', () => {
  it('splits the line around the link', () => {
    const m = one('The spawn is in `src/main/pty.ts`, for now.')
    expect([m.before, m.shown, m.after]).toEqual([
      'The spawn is in ',
      'src/main/pty.ts',
      ', for now.'
    ])
  })

  it('strips markdown from the text', () => {
    const m = one('- **Spawn** lives in [the pty](src/pty.ts) and `other` code')
    expect([m.before, m.shown, m.after]).toEqual(['Spawn lives in ', 'the pty', ' and other code'])
  })

  it('drops heading, quote and numbered markers', () => {
    expect(one('## See src/a.ts').before).toBe('See ')
    expect(one('> See src/a.ts').before).toBe('See ')
    expect(one('12. See src/a.ts').before).toBe('See ')
  })

  it('reads a table row as text, and skips its rule', () => {
    const [m] = extractMentions([say('| File | Why |\n|---|---|\n| src/a.ts | the pty |')])
    expect([m.before, m.shown, m.after]).toEqual(['', 'src/a.ts', ' · the pty'])
  })

  it('a link alone on its line borrows the line before it', () => {
    const m = one('Here is the release:\n\nhttps://example.com/r')
    expect(m.before).toBe('Here is the release: ')
    expect(m.after).toBe('')
  })

  it('clips long lines around the link, at word boundaries', () => {
    const words = (n: number): string => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')
    const m = one(`${words(40)} src/a.ts ${words(40)}`)
    expect(m.before.startsWith('…word')).toBe(true)
    expect(m.before.length).toBeLessThan(95)
    expect(m.after.endsWith('…')).toBe(true)
    expect(m.after.length).toBeLessThan(135)
    expect(m.after).toMatch(/word\d+…$/)
  })
})

describe('buildRows', () => {
  const local = (
    path: string
  ): { path: string; isDir: boolean; runnable: boolean; mtime: number } => ({
    path,
    isDir: false,
    runnable: false,
    mtime: 0
  })
  const mentions = (text: string): Mention[] => extractMentions([say(text)])

  it('keeps only local paths main confirmed', () => {
    const { files } = buildRows(
      mentions('a/real.ts and a/gone.ts'),
      {
        'a/real.ts': local('D:\\a\\real.ts'),
        'a/gone.ts': null
      },
      true
    )
    expect(files.map((r) => r.target)).toEqual(['a/real.ts'])
  })

  it('leaves local rows out until they are checked', () => {
    expect(buildRows(mentions('a/real.ts'), {}, true).files).toEqual([])
  })

  it('sorts newest first, in separate sections', () => {
    const { web, files } = buildRows(
      mentions('https://a.example/ then x/one.ts then https://b.example/ then x/two.ts'),
      { 'x/one.ts': local('D:\\x\\one.ts'), 'x/two.ts': local('D:\\x\\two.ts') },
      true
    )
    expect(web.map((r) => r.key)).toEqual(['https://b.example/', 'https://a.example/'])
    expect(files.map((r) => r.target)).toEqual(['x/two.ts', 'x/one.ts'])
  })

  it('one row per target, counting mentions, carrying the latest', () => {
    const { web } = buildRows(
      extractMentions([say('first https://a.example/'), say('second https://a.example/')]),
      {},
      true
    )
    expect(web).toHaveLength(1)
    expect(web[0].count).toBe(2)
    expect(web[0].mention.before).toBe('second ')
  })

  it('merges two spellings of a file, and casings where the host ignores case', () => {
    const text = 'x/a.ts:1 and X/A.ts and D:/p/x/a.ts'
    const checked = {
      'x/a.ts': local('D:\\p\\x\\a.ts'),
      'X/A.ts': local('D:\\p\\X\\A.ts'),
      'D:/p/x/a.ts': local('D:\\p\\x\\a.ts')
    }
    expect(buildRows(mentions(text), checked, true).files).toHaveLength(1)
    expect(buildRows(mentions(text), checked, true).files[0].count).toBe(3)
    expect(buildRows(mentions(text), checked, false).files).toHaveLength(2)
  })
})

describe('labels', () => {
  it('webLabel shows the real host, not the text as written', () => {
    expect(webLabel('https://github.com@evil.example/x')).toEqual({
      name: 'evil.example',
      rest: '/x'
    })
    expect(webLabel('https://example.com/')).toEqual({ name: 'example.com', rest: '' })
    expect(webLabel('http://localhost:5173/a?b=1#c')).toEqual({
      name: 'localhost:5173',
      rest: '/a?b=1#c'
    })
  })

  it('localLabel is relative inside the session and absolute outside it', () => {
    const cwd = String.raw`D:\p\app`
    expect(localLabel(String.raw`D:\p\app\src\a.ts`, cwd, true)).toEqual({
      name: 'a.ts',
      rest: 'src'
    })
    expect(localLabel(String.raw`D:\p\app\a.ts`, cwd, true)).toEqual({ name: 'a.ts', rest: '' })
    expect(localLabel(String.raw`d:\P\APP\src\a.ts`, cwd, true)).toEqual({
      name: 'a.ts',
      rest: 'src'
    })
    expect(localLabel(String.raw`D:\p\app`, cwd, true)).toEqual({ name: 'app', rest: '' })
    expect(localLabel(String.raw`D:\p\appendix\a.ts`, cwd, true)).toEqual({
      name: 'a.ts',
      rest: String.raw`D:\p\appendix`
    })
    expect(localLabel('/Users/me/app/src/a.ts', '/Users/me/app', false)).toEqual({
      name: 'a.ts',
      rest: 'src'
    })
  })
})

describe('files the agent sent', () => {
  it('lists each path, with the caption as its line', () => {
    const found = extractMentions([
      { kind: 'sent', caption: 'Edit layout\n grid', files: ['~\\tmp\\clip-radius.png', 'b.txt'] }
    ])
    expect(found).toEqual([
      {
        kind: 'local',
        target: '~\\tmp\\clip-radius.png',
        who: 'assistant',
        before: 'Sent ',
        shown: 'clip-radius.png',
        after: ': Edit layout grid'
      },
      {
        kind: 'local',
        target: 'b.txt',
        who: 'assistant',
        before: 'Sent ',
        shown: 'b.txt',
        after: ': Edit layout grid'
      }
    ])
  })

  it('needs no caption, and reads in order with the prose', () => {
    const found = extractMentions([
      { kind: 'assistant', text: 'see a/one.ts' },
      { kind: 'sent', caption: '', files: ['a/two.png'] }
    ])
    expect(found.map((m) => m.target)).toEqual(['a/one.ts', 'a/two.png'])
    expect(found[1].after).toBe('')
  })
})

describe('isTaskOutput', () => {
  const row = (path: string, isDir = false): LinkRow => ({
    key: path,
    target: path,
    count: 1,
    mention: extractMentions([{ kind: 'assistant', text: 'x.ts' }])[0],
    local: { path, isDir, runnable: false, mtime: 0 }
  })

  it('is a task output file, and nothing else', () => {
    expect(isTaskOutput(row('C:\\t\\tasks\\a43.output'))).toBe(true)
    expect(isTaskOutput(row('C:\\t\\tasks\\A43.OUTPUT'))).toBe(true)
    expect(isTaskOutput(row('C:\\t\\a.output.ts'))).toBe(false)
    expect(isTaskOutput(row('C:\\t\\x.output', true))).toBe(false)
    expect(isTaskOutput({ ...row('x'), local: null })).toBe(false)
  })
})

describe('timeLabel', () => {
  const at = (y: number, mo: number, d: number, h = 0, mi = 0): number =>
    new Date(y, mo - 1, d, h, mi).getTime()
  const now = at(2026, 11, 29, 18, 0)

  it('shows the time today, the date this year, and the year before that', () => {
    expect(timeLabel(at(2026, 11, 29, 9, 5), now, 'en-GB')).toBe('09:05')
    expect(timeLabel(at(2026, 11, 28, 23, 59), now, 'en-GB')).toBe('28 Nov')
    expect(timeLabel(at(2025, 11, 29, 9, 5), now, 'en-GB')).toBe('29 Nov 2025')
  })
})
