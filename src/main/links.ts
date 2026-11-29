import { ipcMain, shell } from 'electron'
import { stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { posix, win32 } from 'node:path'
import { fileURLToPath } from 'node:url'

// The Links tab's filesystem side. The renderer finds candidates in conversation
// text (renderer/links.ts), which is untrusted input, so everything that touches
// the disk or the shell is decided here, again, on every call.

const MAX_PATH_LENGTH = 1024
const MAX_CHECK = 2000

// A candidate as an absolute path, or null if it must not reach the filesystem.
// `platform` is a parameter so both hosts' rules can be tested from either.
//
// A UNC path is refused outright, because stat'ing one makes Windows offer the
// user's credentials to whichever server the conversation text named. So are an
// NTFS alternate stream (a.txt:b.exe) and a drive-relative path (C:foo).
export function resolveLocal(
  cwd: string,
  raw: string,
  platform: NodeJS.Platform = process.platform
): string | null {
  if (!raw || raw.length > MAX_PATH_LENGTH || raw.includes('\0')) return null
  const windows = platform === 'win32'
  const path = windows ? win32 : posix

  let candidate = raw
  if (/^file:/i.test(candidate)) {
    if (!/^file:\/\/\//i.test(candidate)) return null
    try {
      candidate = fileURLToPath(candidate, { windows })
    } catch {
      return null
    }
  }
  if (candidate === '~' || /^~[\\/]/.test(candidate)) {
    candidate = path.join(homedir(), candidate.slice(1))
  }

  if (windows) {
    if (/^[\\/]{2}/.test(candidate)) return null
    // Git Bash spells C:\Users as /c/Users. Any other rooted path isn't one on
    // this host: it's a route or a slash command, not the current drive's root.
    const msys = /^\/([a-zA-Z])(\/.*)?$/.exec(candidate)
    if (msys) candidate = `${msys[1].toUpperCase()}:${msys[2] ?? '\\'}`
    else if (/^[\\/]/.test(candidate)) return null
    if (candidate.lastIndexOf(':') > 1) return null
    if (/^[a-zA-Z]:(?![\\/])/.test(candidate)) return null
  } else if (candidate.startsWith('//')) {
    return null
  }

  const resolved = path.resolve(cwd, candidate)
  // A UNC cwd resolves relative candidates onto the share, which is the same
  // automatic network touch as above.
  return windows && resolved.startsWith('\\\\') ? null : resolved
}

// File types whose default "open" runs code rather than showing it. Opening one
// falls back to its folder. `.js` is the reason this exists: on stock Windows a
// double-clicked .js runs under Windows Script Host.
const RUNNABLE = new Set(
  // Windows: programs, installers, shortcuts
  (
    'exe com scr pif cpl msi msp msc appx appxbundle msix application appref-ms gadget ' +
    'lnk url website scf library-ms searchconnector-ms settingcontent-ms diagcab inf reg ' +
    // Windows: scripts
    'bat cmd ps1 psm1 psd1 vb vbe vbs js jse ws wsf wsh hta ' +
    // Cross-platform runtimes that register a double-click handler
    'py pyw pyz jar sh bash zsh fish pl rb ' +
    // macOS
    'app command terminal tool workflow pkg mpkg dmg action osax'
  ).split(' ')
)

export function isRunnable(filePath: string): boolean {
  // Windows ignores trailing dots and spaces, so `run.bat.` is run.bat.
  const name = filePath.replace(/[. ]+$/, '')
  const ext = /\.([^.\\/]+)$/.exec(name)?.[1]?.toLowerCase()
  return ext !== undefined && RUNNABLE.has(ext)
}

export interface LocalTarget {
  path: string
  isDir: boolean
  runnable: boolean
  // Last modified, epoch ms.
  mtime: number
}

// Null for anything that isn't an existing file or folder, which also rules out
// devices like NUL.
async function inspect(cwd: string, raw: string): Promise<LocalTarget | null> {
  const path = resolveLocal(cwd, raw)
  if (!path) return null
  try {
    const info = await stat(path)
    if (!info.isFile() && !info.isDirectory()) return null
    return {
      path,
      isDir: info.isDirectory(),
      runnable: isRunnable(path),
      mtime: info.mtimeMs
    }
  } catch {
    return null
  }
}

export function registerLinkHandlers(): void {
  ipcMain.handle('links:check', async (_event, cwd: string, raws: string[]) => {
    const unique = [...new Set(raws)].slice(0, MAX_CHECK)
    const targets = await Promise.all(unique.map((raw) => inspect(cwd, raw)))
    return Object.fromEntries(unique.map((raw, i) => [raw, targets[i]]))
  })

  // Re-resolved rather than handed a path: the checks above hold for what is
  // opened, not just for what was listed.
  ipcMain.on('links:open', (_event, cwd: string, raw: string) => {
    void inspect(cwd, raw).then((target) => {
      if (!target) return
      if (target.runnable) shell.showItemInFolder(target.path)
      else void shell.openPath(target.path)
    })
  })

  ipcMain.on('links:reveal', (_event, cwd: string, raw: string) => {
    void inspect(cwd, raw).then((target) => {
      if (target) shell.showItemInFolder(target.path)
    })
  })
}
