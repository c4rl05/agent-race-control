import { describe, expect, it } from 'vitest'
import { screenStatus, __regions } from './screen'
import {
  IDLE,
  WORKING,
  BLOCKED_PERMISSION,
  BLOCKED_TRUST,
  IDLE_NAMED,
  BLOCKED_QUESTION_NAMED,
  BLOCKED_PERMISSION_NAMED
} from './screens.fixtures'
import { CODEX_WORKING, CODEX_IDLE } from './codex.fixtures'

const {
  isHorizontalRule,
  isTitledRule,
  bottomNonEmptyLines,
  afterLastHorizontalRule,
  dialogRegion,
  promptBoxBody
} = __regions

describe('screenStatus on real 2.1.261 screens', () => {
  it('reads a settled prompt box as idle', () => {
    expect(screenStatus(IDLE)).toBe('idle')
  })

  it('reads a running turn as running', () => {
    expect(screenStatus(WORKING)).toBe('running')
  })

  it('reads a tool permission dialog as waiting', () => {
    expect(screenStatus(BLOCKED_PERMISSION)).toBe('waiting')
  })

  it('reads the workspace-trust form as waiting', () => {
    expect(screenStatus(BLOCKED_TRUST)).toBe('waiting')
  })
})

describe('screenStatus on a named session, real 2.1.319 screens', () => {
  // The name's titled border closes an open dialog from underneath. Taken for
  // the dialog's top edge it left nothing to read, and the idle title glyph
  // painted a renamed session green while it waited on you.
  it('reads a permission dialog as waiting', () => {
    expect(screenStatus(BLOCKED_PERMISSION_NAMED)).toBe('waiting')
  })

  it('reads a question dialog as waiting', () => {
    expect(screenStatus(BLOCKED_QUESTION_NAMED)).toBe('waiting')
  })

  it('still reads a settled prompt box as idle', () => {
    expect(screenStatus(IDLE_NAMED)).toBe('idle')
  })
})

describe('the case the title alone gets wrong', () => {
  // The whole reason the screen scan exists. A session parked on a permission
  // dialog still reports the IDLE title glyph, so a title-only technique would
  // paint it green — the one colour that means "nothing wants you".
  it('a blocked session reports the idle title glyph, and is still waiting', () => {
    expect(BLOCKED_PERMISSION.title.startsWith('✳ ')).toBe(true)
    expect(screenStatus({ title: BLOCKED_PERMISSION.title, lines: [] })).toBe('idle')
    expect(screenStatus(BLOCKED_PERMISSION)).toBe('waiting')
  })

  it('the screen carries a running turn even with no title at all', () => {
    expect(screenStatus({ title: '', lines: WORKING.lines })).toBe('running')
  })

  it('a running title outranks everything below it', () => {
    // Working title over an otherwise-idle screen: the title wins (priority 1100).
    expect(screenStatus({ title: '◐ Anything', lines: IDLE.lines })).toBe('running')
  })
})

describe('lines that must NOT read as running', () => {
  const box = [
    '────────────────────────',
    '❯ ',
    '────────────────────────',
    '  demo Opus 5 (1M context)                    /rc'
  ]

  it('a finished turn line has no ellipsis or elapsed parenthetical', () => {
    expect(screenStatus({ title: '✳ demo', lines: ['✻ Brewed for 2s · done 9:50', ...box] })).toBe(
      'idle'
    )
    expect(screenStatus({ title: '✳ demo', lines: ['✻ Worked for 7s · done 9:51', ...box] })).toBe(
      'idle'
    )
  })

  it('the mode footer only counts while it offers the interrupt', () => {
    expect(
      screenStatus({ title: '✳ demo', lines: [...box, '  ⏸ manual mode on · ← for agents'] })
    ).toBe('idle')
    expect(
      screenStatus({
        title: '✳ demo',
        lines: [...box, '  ⏵⏵ auto mode on (shift+tab to cycle) · ← for agents']
      })
    ).toBe('idle')
    expect(
      screenStatus({
        title: '',
        lines: [...box, '  ⏵⏵ auto mode on · 1 shell · esc to interrupt']
      })
    ).toBe('running')
  })

  it('every captured spinner frame is recognised in the activity line', () => {
    for (const frame of ['*', '·', '✢', '✶', '✻', '✽']) {
      expect(
        screenStatus({ title: '', lines: [`${frame} Baking… (7s · ↓ 338 tokens)`, ...box] })
      ).toBe('running')
    }
  })
})

describe('drift safety', () => {
  it('an unrecognisable screen has no opinion rather than a guess', () => {
    expect(screenStatus({ title: '', lines: [] })).toBe(null)
    expect(screenStatus({ title: 'claude', lines: ['some future TUI nobody has seen'] })).toBe(null)
  })

  it('overlays that are neither working nor blocked hold the previous colour', () => {
    expect(
      screenStatus({
        title: '✳ demo',
        lines: ['showing detailed transcript', 'ctrl+o to toggle', '↑↓ scroll']
      })
    ).toBe(null)
  })
})

describe('regions', () => {
  it('isHorizontalRule takes a full run or three-plus with a tail', () => {
    expect(isHorizontalRule('────────')).toBe(true)
    expect(isHorizontalRule('  ────  ')).toBe(true)
    expect(isHorizontalRule('─── Read file')).toBe(true) // 3+ then text
    expect(isHorizontalRule('─ x')).toBe(false) // too short to be a border
    expect(isHorizontalRule('')).toBe(false)
    expect(isHorizontalRule('❯ 1. Yes')).toBe(false)
  })

  it('isTitledRule is a border carrying text, not a bare one', () => {
    expect(isTitledRule('──────── Build the login form ─')).toBe(true)
    expect(isTitledRule('─── Read file')).toBe(true)
    expect(isTitledRule('────────')).toBe(false)
    expect(isTitledRule('  ────  ')).toBe(false)
    expect(isTitledRule('❯ 1. Yes')).toBe(false)
    expect(isTitledRule('')).toBe(false)
  })

  it('dialogRegion reads above a titled border that closes the screen', () => {
    const region = dialogRegion(BLOCKED_PERMISSION_NAMED.lines).join('\n')
    expect(region).toContain('Do you want to proceed?')
    expect(region).toContain('Esc to cancel')
    expect(region).not.toContain('Build the login form')
    // Blank rows under the border don't hide it.
    expect(dialogRegion(['─── top', 'body', '─── name ─', '', ''])).toEqual(['body'])
  })

  it('dialogRegion leaves every other screen to the last border', () => {
    expect(dialogRegion(BLOCKED_PERMISSION.lines)).toEqual(
      afterLastHorizontalRule(BLOCKED_PERMISSION.lines)
    )
    // The named input box's titled border has the box under it: a top edge.
    expect(dialogRegion(IDLE_NAMED.lines)).toEqual(afterLastHorizontalRule(IDLE_NAMED.lines))
    expect(dialogRegion(IDLE_NAMED.lines).join('\n')).not.toContain('❯')
    // A bare border at the bottom is not a name, so it isn't skipped.
    expect(dialogRegion(['─── top', 'body', '────────'])).toEqual([])
  })

  it('promptBoxBody is the span between the last two borders', () => {
    // xterm's translateToString trims the row, so the empty input line is a
    // bare marker — which is exactly what the app will scan.
    expect(promptBoxBody(IDLE.lines)).toEqual(['❯'])
  })

  it('promptBoxBody is absent while a dialog is up — a dialog has one border', () => {
    // This is what stops "❯ 1. Yes" from ever reading as the input prompt.
    expect(promptBoxBody(BLOCKED_TRUST.lines)).toBe(null)
    expect(promptBoxBody(BLOCKED_PERMISSION.lines)).toBe(null)
  })

  it('afterLastHorizontalRule is where a dialog lives', () => {
    const region = afterLastHorizontalRule(BLOCKED_PERMISSION.lines).join('\n')
    expect(region).toContain('Do you want to proceed?')
    expect(region).toContain('❯ 1. Yes')
    expect(region).toContain('Esc to cancel')
    // The settled prompt box leaves only its footer below the last border.
    expect(afterLastHorizontalRule(IDLE.lines).join('\n')).not.toContain('❯')
  })

  it('bottomNonEmptyLines counts non-empty rows but keeps the blanks between', () => {
    expect(bottomNonEmptyLines(['a', '', 'b', '', ''], 2)).toEqual(['a', '', 'b', '', ''])
    expect(bottomNonEmptyLines(['a', '', 'b', '', ''], 1)).toEqual(['b', '', ''])
    expect(bottomNonEmptyLines(['', ''], 3)).toEqual([])
  })
})

describe('screenStatus on real Codex 0.153.4 screens', () => {
  it('reads a running turn as running', () => {
    expect(screenStatus(CODEX_WORKING, 'codex')).toBe('running')
  })

  it('reads a settled composer as idle', () => {
    expect(screenStatus(CODEX_IDLE, 'codex')).toBe('idle')
  })

  it('takes the state from the title, which for codex carries all three', () => {
    // The whole reason codex needs no hook channel: unlike Claude, its title
    // distinguishes waiting from idle on its own.
    const lines = CODEX_IDLE.lines
    expect(screenStatus({ title: '⠹ demo', lines }, 'codex')).toBe('running')
    expect(screenStatus({ title: 'Action Required — demo', lines }, 'codex')).toBe('waiting')
    expect(screenStatus({ title: 'demo', lines }, 'codex')).toBe('idle')
  })

  it('falls back to the screen when the title says nothing', () => {
    expect(
      screenStatus(
        { title: '', lines: ['• Working (39s • esc to interrupt)', '› Ask Codex to do anything'] },
        'codex'
      )
    ).toBe('running')
    expect(
      screenStatus(
        {
          title: '',
          lines: ['› Ask Codex', 'Allow command?', 'press enter to confirm or esc to cancel']
        },
        'codex'
      )
    ).toBe('waiting')
  })

  it('a Working line left on screen without the interrupt hint is not running', () => {
    expect(screenStatus({ title: '', lines: ['• Working (39s)', '› Ask Codex'] }, 'codex')).toBe(
      null
    )
  })

  it('the two rule sets do not bleed into each other', () => {
    // Codex's braille frames are Claude's OLD spinner, and Claude's settled
    // title glyph means nothing to codex — read under the wrong set both lie.
    expect(screenStatus({ title: '⠹ demo', lines: [] }, 'codex')).toBe('running')
    expect(screenStatus({ title: 'demo', lines: [] }, 'codex')).toBe('idle')
    expect(screenStatus({ title: 'demo', lines: [] }, 'claude')).toBe(null)
  })
})
