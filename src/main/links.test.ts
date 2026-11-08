import { beforeEach, describe, expect, it, vi } from 'vitest'

const home = vi.hoisted(() => ({ dir: '' }))
vi.mock('electron', () => ({ ipcMain: {}, shell: {} }))
vi.mock('node:os', () => ({ homedir: () => home.dir }))

import { isRunnable, resolveLocal } from './links'

const CWD = String.raw`D:\Projects\app`
const win = (raw: string, cwd = CWD): string | null => resolveLocal(cwd, raw, 'win32')
const mac = (raw: string): string | null => resolveLocal('/Users/me/app', raw, 'darwin')

describe('resolveLocal on Windows', () => {
  beforeEach(() => {
    home.dir = String.raw`C:\Users\me`
  })

  it('resolves relative paths against the session cwd', () => {
    expect(win('src/main/pty.ts')).toBe(String.raw`D:\Projects\app\src\main\pty.ts`)
    expect(win('./README.md')).toBe(String.raw`D:\Projects\app\README.md`)
    expect(win('../other/x.ts')).toBe(String.raw`D:\Projects\other\x.ts`)
    expect(win('package.json')).toBe(String.raw`D:\Projects\app\package.json`)
  })

  it('keeps absolute paths, in either slash', () => {
    expect(win(String.raw`C:\Program Files\Git\bin`)).toBe(String.raw`C:\Program Files\Git\bin`)
    expect(win('C:/Users/me/a.txt')).toBe(String.raw`C:\Users\me\a.txt`)
  })

  it("reads Git Bash's spelling of a drive", () => {
    expect(win('/c/Users/me/a.txt')).toBe(String.raw`C:\Users\me\a.txt`)
    expect(win('/d')).toBe('D:\\')
  })

  it('expands the home directory', () => {
    expect(win('~/notes.md')).toBe(String.raw`C:\Users\me\notes.md`)
    expect(win('~')).toBe(String.raw`C:\Users\me`)
  })

  it('reads file URLs', () => {
    expect(win('file:///C:/Users/me/a%20b.txt')).toBe(String.raw`C:\Users\me\a b.txt`)
  })

  // The one that matters: stat'ing these offers the user's credentials to the
  // server the conversation text named.
  it('refuses every spelling of a network path', () => {
    expect(win(String.raw`\\server\share\a.txt`)).toBe(null)
    expect(win('//server/share/a.txt')).toBe(null)
    expect(win(String.raw`\/server\share`)).toBe(null)
    expect(win('file://server/share/a.txt')).toBe(null)
    expect(win(String.raw`\\?\C:\Windows`)).toBe(null)
    expect(win(String.raw`\\.\pipe\x`)).toBe(null)
  })

  it('refuses relative paths when the cwd itself is a share', () => {
    expect(win('a.txt', String.raw`\\server\share`)).toBe(null)
  })

  it('refuses a rooted path that is not a drive: routes and slash commands', () => {
    expect(win('/api/users')).toBe(null)
    expect(win('/rename')).toBe(null)
    expect(win(String.raw`\Windows`)).toBe(null)
  })

  it('refuses alternate streams and drive-relative paths', () => {
    expect(win('a.txt:b.exe')).toBe(null)
    expect(win(String.raw`C:\a.txt:b.exe`)).toBe(null)
    expect(win('C:foo')).toBe(null)
  })

  it('refuses junk', () => {
    expect(win('')).toBe(null)
    expect(win('a\0b')).toBe(null)
    expect(win('a'.repeat(2000))).toBe(null)
    expect(win('file:not-a-url')).toBe(null)
  })
})

describe('resolveLocal on macOS', () => {
  beforeEach(() => {
    home.dir = '/Users/me'
  })

  it('resolves relative and absolute paths', () => {
    expect(mac('src/a.ts')).toBe('/Users/me/app/src/a.ts')
    expect(mac('/etc/hosts')).toBe('/etc/hosts')
    expect(mac('file:///etc/hosts')).toBe('/etc/hosts')
  })

  it('expands the home directory', () => {
    expect(mac('~/a.md')).toBe('/Users/me/a.md')
  })

  it('refuses a double-slash root', () => {
    expect(mac('//server/share')).toBe(null)
  })
})

describe('isRunnable', () => {
  it('flags what a double-click would run', () => {
    for (const name of [
      'a.exe',
      'a.bat',
      'a.cmd',
      'a.ps1',
      'a.js',
      'a.vbs',
      'a.hta',
      'a.lnk',
      'a.url',
      'a.msi',
      'a.py',
      'a.sh',
      'a.jar',
      'A.EXE',
      'Calc.app',
      'run.command'
    ]) {
      expect(isRunnable(name), name).toBe(true)
    }
  })

  it('sees through the trailing dots and spaces Windows ignores', () => {
    expect(isRunnable('run.bat.')).toBe(true)
    expect(isRunnable('run.bat ')).toBe(true)
    expect(isRunnable('run.bat. .')).toBe(true)
  })

  it('reads only the last extension, across either separator', () => {
    expect(isRunnable(String.raw`D:\a\run.bat`)).toBe(true)
    expect(isRunnable('notes.bat.txt')).toBe(false)
    expect(isRunnable(String.raw`D:\scripts.js\readme`)).toBe(false)
  })

  it('leaves documents and source alone', () => {
    for (const name of [
      'a.md',
      'a.ts',
      'a.json',
      'a.png',
      'a.pdf',
      'a.txt',
      'a.html',
      'Makefile'
    ]) {
      expect(isRunnable(name), name).toBe(false)
    }
  })
})
