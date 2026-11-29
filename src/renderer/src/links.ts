// The Links tab's reading of a conversation: which links it mentions, and the
// text around each. Pure. Conversation text is untrusted and this deliberately
// over-matches local paths, because main stats every candidate (main/links.ts)
// and only what exists becomes a link.

export type Who = 'user' | 'assistant'

export interface Mention {
  kind: 'web' | 'local'
  // Web: the parsed URL's href. Local: as written, minus any line suffix, for
  // main to resolve.
  target: string
  who: Who
  // The source line split around the link, markdown stripped, clipped.
  before: string
  shown: string
  after: string
}

// One of each span a line can hold, in priority order, with the last alternative
// taking any other token: a markdown link (1 label, 2 target), an inline code
// span (3), an autolink (4), a bare URL (5), a token (6).
const SPAN =
  /!?\[([^\]\n]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|`([^`\n]+)`|<(https?:\/\/[^>\s]+)>|((?:https?|file):\/\/[^\s<>"'`]+)|([^\s`<>"'|()[\]{}*,;]+)/g

const LINE_SUFFIX = /(?::\d+(?:[:-]\d+)?|#L\d+(?:-L?\d+)?|\(\d+(?:,\d+)?\))$/
const EXTENSION = /\.[A-Za-z][A-Za-z0-9]{0,9}$/
const ABSOLUTE = /^(?:[A-Za-z]:[\\/]|~[\\/]|\/)/
const MAX_CANDIDATE = 400
const CLIP_BEFORE = 90
const CLIP_AFTER = 130

// A path-shaped token, tidied, or null. Loose on purpose: stat decides.
function localTarget(raw: string, spaced = false): string | null {
  const path = raw
    .replace(/^@/, '') // Claude Code's @file mention
    .replace(/[.:!?'"]+$/, '')
    .replace(LINE_SUFFIX, '')
  if (!path || path.length > MAX_CANDIDATE || path.startsWith('-')) return null
  if (/[$%{}*?<>|="&;,]/.test(path)) return null
  if (/^[\d./:_-]+$/.test(path)) return null // versions, dates, fractions
  if (/\s/.test(path) && !spaced && !ABSOLUTE.test(path)) return null // a command, not a path
  return /[\\/]/.test(path) || EXTENSION.test(path) ? path : null
}

// `spaced`: the text is known to be a target, so a space can't mean a command.
function classify(raw: string, spaced = false): Pick<Mention, 'kind' | 'target'> | null {
  if (/^https?:\/\//i.test(raw)) {
    try {
      return { kind: 'web', target: new URL(raw).href }
    } catch {
      return null
    }
  }
  if (/^file:\/\/\//i.test(raw)) return { kind: 'local', target: raw }
  // A scheme isn't followed by a digit: b.ts:4 is a file and a line.
  if (/^[a-z][a-z0-9+.-]*:(?:\/\/|[^\\/\d])/i.test(raw) && !/^[a-z]:/i.test(raw)) return null
  const target = localTarget(raw, spaced)
  return target ? { kind: 'local', target } : null
}

// A markdown target may be percent-encoded and carry a heading anchor.
function classifyMarkdownTarget(raw: string): Pick<Mention, 'kind' | 'target'> | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[a-z]:/i.test(raw)) return classify(raw)
  const bare = raw.replace(/#.*$/, '')
  if (!bare) return null
  let decoded = bare
  try {
    decoded = decodeURI(bare)
  } catch {
    // not encoded after all
  }
  return classify(decoded, true)
}

// A bare URL's trailing punctuation belongs to the sentence, and so does a
// closing bracket it never opened.
function trimUrl(url: string): string {
  let end = url.length
  for (;;) {
    const last = url[end - 1]
    if (/[.,;:!?'"*\]}]/.test(last)) end--
    else if (last === ')') {
      const body = url.slice(0, end)
      if (body.split('(').length >= body.split(')').length) break
      end--
    } else break
  }
  return url.slice(0, end)
}

const clipStart = (text: string): string => {
  if (text.length <= CLIP_BEFORE) return text
  const cut = text.slice(-CLIP_BEFORE)
  return `…${cut.slice(cut.indexOf(' ') + 1)}`
}

const clipEnd = (text: string): string => {
  if (text.length <= CLIP_AFTER) return text
  const cut = text.slice(0, CLIP_AFTER)
  const space = cut.lastIndexOf(' ')
  return `${space > 0 ? cut.slice(0, space) : cut}…`
}

interface Hit {
  link: Pick<Mention, 'kind' | 'target'>
  start: number
  end: number
}

// One line's plain text, and where its links sit in it.
function readLine(source: string): { clean: string; hits: Hit[] } {
  const line = source
    .replace(/^\s*(?:(?:[-*+]|\d+[.)]|#{1,6}|>)\s+)+/, '')
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
  const literal = (text: string): string => text.replace(/\*+/g, '').replace(/\s*\|\s*/g, ' · ')
  const hits: Hit[] = []
  let clean = ''
  let at = 0
  const add = (shown: string, link: Hit['link'] | null): void => {
    if (link) hits.push({ link, start: clean.length, end: clean.length + shown.length })
    clean += shown
  }
  for (const match of line.matchAll(SPAN)) {
    clean += literal(line.slice(at, match.index))
    at = match.index + match[0].length
    const [, label, target, code, autolink, url, token] = match
    if (target !== undefined) {
      add(label || target, classifyMarkdownTarget(target))
    } else if (code !== undefined) {
      add(code, classify(code.trim()))
    } else if (autolink !== undefined) {
      add(autolink, classify(autolink))
    } else if (url !== undefined) {
      const trimmed = trimUrl(url)
      add(trimmed, classify(trimmed))
      clean += literal(url.slice(trimmed.length))
    } else if (token !== undefined) {
      const link = classify(token)
      // The token's own trailing punctuation stays sentence text.
      const shown = link ? token.replace(/[.:!?'"]+$/, '') : token
      add(shown, link)
      clean += token.slice(shown.length)
    }
  }
  clean += literal(line.slice(at))
  return { clean, hits }
}

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/

function mentionsIn(text: string, who: Who): Mention[] {
  const out: Mention[] = []
  let fence = ''
  let previous = ''
  for (const source of text.split('\n')) {
    const marker = FENCE.exec(source)
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      ) {
        fence = ''
      }
      continue
    }
    if (marker) {
      fence = marker[1]
      continue
    }
    if (TABLE_RULE.test(source) && source.includes('-')) continue
    const { clean, hits } = readLine(source)
    for (const { link, start, end } of hits) {
      const before = clean.slice(0, start).trimStart()
      const after = clean.slice(end).trimEnd()
      // A link alone on its line says nothing about itself; the line that
      // introduced it does.
      const alone = !before.trim() && !after.trim()
      out.push({
        ...link,
        who,
        before: clipStart(alone && previous ? `${previous} ` : before),
        shown: clean.slice(start, end),
        after: clipEnd(after)
      })
    }
    if (clean.trim()) previous = clean.trim()
  }
  return out
}

// By message text, like the markdown cache: the tab re-reads on every appended
// batch, and a message never changes. Bounded, oldest out first.
const cache = new Map<string, Mention[]>()
const CACHE_MAX = 2000

// A file the agent sent you (SendUserFile): each path is a mention, and the
// caption is its context.
function sentMentions(caption: string, files: string[]): Mention[] {
  const about = caption.replace(/\s+/g, ' ').trim()
  return files.map((file) => ({
    kind: 'local',
    target: file,
    who: 'assistant',
    before: 'Sent ',
    shown:
      file
        .split(/[\\/]+/)
        .filter(Boolean)
        .at(-1) ?? file,
    after: about ? clipEnd(`: ${about}`) : ''
  }))
}

// Every mention in reading order. Only your prompts, the agent's prose and the
// files it sent you: a compaction summary restates them, and a file's listing
// is a code fence.
export function extractMentions(
  items: { kind: string; text?: string; caption?: string; files?: string[] }[]
): Mention[] {
  const out: Mention[] = []
  for (const item of items) {
    if (item.kind === 'sent' && item.files?.length) {
      out.push(...sentMentions(item.caption ?? '', item.files))
      continue
    }
    if ((item.kind !== 'user' && item.kind !== 'assistant') || !item.text) continue
    const key = `${item.kind}\0${item.text}`
    let found = cache.get(key)
    if (!found) {
      found = mentionsIn(item.text, item.kind)
      cache.set(key, found)
      if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
    }
    out.push(...found)
  }
  return out
}

export interface LocalTarget {
  path: string
  isDir: boolean
  runnable: boolean
  // Last modified, epoch ms.
  mtime: number
}

export interface LinkRow {
  key: string
  target: string
  count: number
  mention: Mention
  // Local rows only.
  local: LocalTarget | null
}

// One row per target, newest first, carrying its latest mention. Local mentions
// that main didn't confirm aren't links. Two spellings of one file are one row,
// and on a case-insensitive host so are two casings.
export function buildRows(
  mentions: Mention[],
  checked: Record<string, LocalTarget | null>,
  foldCase: boolean
): { web: LinkRow[]; files: LinkRow[] } {
  const rows = new Map<string, LinkRow>()
  for (let i = mentions.length - 1; i >= 0; i--) {
    const mention = mentions[i]
    const local = mention.kind === 'local' ? (checked[mention.target] ?? null) : null
    if (mention.kind === 'local' && !local) continue
    const key = local ? (foldCase ? local.path.toLowerCase() : local.path) : mention.target
    const row = rows.get(key)
    if (row) row.count++
    else rows.set(key, { key, target: mention.target, count: 1, mention, local })
  }
  const all = [...rows.values()]
  return { web: all.filter((r) => !r.local), files: all.filter((r) => r.local) }
}

// A background task's output file (…\tasks\<id>.output), which every task
// notification names. The Files section can hide them.
export const isTaskOutput = (row: LinkRow): boolean =>
  !!row.local && !row.local.isDir && /\.output$/i.test(row.local.path)

// A file row's modified time: the time if it's today, else the date, with the
// year only when it isn't this one.
export function timeLabel(mtime: number, now: number, locale?: string): string {
  const when = new Date(mtime)
  const today = new Date(now)
  if (when.toDateString() === today.toDateString()) {
    return when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }
  return when.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(when.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' })
  })
}

// A web row's title. The host comes from the parsed URL, never the text as
// written: https://github.com@evil.example reads evil.example.
export function webLabel(href: string): { name: string; rest: string } {
  try {
    const url = new URL(href)
    const path = url.pathname === '/' ? '' : url.pathname
    return { name: url.host, rest: `${path}${url.search}${url.hash}` }
  } catch {
    return { name: href, rest: '' }
  }
}

// A local row's title: the name, then where it is, relative to the session when
// it's inside it.
export function localLabel(
  path: string,
  cwd: string,
  foldCase: boolean
): { name: string; rest: string } {
  const parts = path.split(/[\\/]+/).filter(Boolean)
  const name = parts.at(-1) ?? path
  const parent = path.slice(0, Math.max(0, path.length - name.length)).replace(/[\\/]+$/, '')
  const base = cwd.replace(/[\\/]+$/, '')
  const fold = (s: string): string => (foldCase ? s.toLowerCase() : s).replace(/\\/g, '/')
  if (fold(path) === fold(base)) return { name, rest: '' }
  const inside = fold(parent) === fold(base) || fold(parent).startsWith(`${fold(base)}/`)
  return { name, rest: inside ? parent.slice(base.length + 1) : parent }
}
