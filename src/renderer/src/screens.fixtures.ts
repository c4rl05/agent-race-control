// Real Claude Code screens (2.1.261 unless marked), captured from a live ConPTY
// session and fed through a headless xterm — the same buffer shape
// Terminal.svelte scans.
// Generated, not hand-typed: only the filesystem paths are neutralised (no
// detection rule reads them). These are the ground truth screen.ts is written
// against; if Claude Code's TUI moves, re-capture rather than adjust the rules
// to fit a guess.

export interface Fixture {
  title: string
  lines: string[]
}

export const IDLE: Fixture = {
  title: '✳ Claude Code',
  lines: [
    '',
    ' ▐▛███▛█   Claude Code v2.1.261',
    '▝▜██████▀  Opus 5 (1M context) with xhigh effort · Claude Max',
    '  ▝▝ ▝▝    ~\\projects\\demo',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    '❯',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    '  fresh1788598511182 Opus 5 (1M context)                                                       /rc',
    '  ⏸ manual mode on · ← for agents'
  ]
}

export const WORKING: Fixture = {
  title: '◑ Git version check',
  lines: [
    '',
    ' ▐▛███▛█   Claude Code v2.1.261',
    '▝▜██████▀  Opus 5 (1M context) with xhigh effort · Claude Max',
    '  ▝▝ ▝▝    ~\\projects\\demo',
    '',
    '',
    '❯ run this bash command and tell me the output: git --version',
    '',
    '  Showing git version',
    '  ⎿  $ git --version',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '· Booping… (2s · ↓ 10 tokens)',
    '                                                                                 ◉ xhigh · /effort',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    '❯',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    '  capture Opus 5 (1M context)                                                                  /rc',
    '  ⏸ manual mode on · ← for agents'
  ]
}

export const BLOCKED_PERMISSION: Fixture = {
  title: '✳ Agent-race-control package version',
  lines: [
    '',
    ' ▐▛███▛█   Claude Code v2.1.261',
    '▝▜██████▀  Opus 5 (1M context) with xhigh effort · Claude Max',
    '  ▝▝ ▝▝    ~\\projects\\demo',
    '',
    '',
    '❯ read the file D:\\projects\\demo\\package.json and tell me its version',
    '',
    "● I'll read that file.",
    '',
    '● Reading D:\\projects\\demo\\package.json',
    '  ⎿  D:\\projects\\demo\\package.json',
    '',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    ' Read file',
    '',
    '  Read(D:\\projects\\demo\\package.json)',
    '',
    ' Do you want to proceed?',
    ' ❯ 1. Yes',
    '   2. Yes, allow reading from /d/projects/demo during this session',
    '   3. No',
    '',
    ' Esc to cancel · Tab to amend',
    '',
    '',
    '',
    '',
    '',
    ''
  ]
}

export const BLOCKED_TRUST: Fixture = {
  title: 'claude',
  lines: [
    '',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    ' Accessing workspace:',
    '',
    ' C:\\projects\\demo',
    ' demo',
    '',
    ' Quick safety check: Is this a project you created or one you trust? (Like your own code, a',
    " well-known open source project, or work from your team). If not, take a moment to review what's in",
    ' this folder first.',
    '',
    " Claude Code'll be able to read, edit, and execute files here.",
    '',
    ' Security guide',
    '',
    ' ❯ No, exit',
    '   Yes, I trust this folder',
    '',
    ' Enter to confirm · Esc to cancel',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    ''
  ]
}

// A NAMED session on Claude Code 2.1.319, captured the same way. The name sits
// in a titled border, which tops the input box and, while a dialog is up, closes
// the dialog from underneath.
export const IDLE_NAMED: Fixture = {
  title: '✳ Build the login form',
  lines: [
    '',
    ' ▐▛███▛█   Claude Code v2.1.319',
    '▝▜██████▀  Opus 5.5 with high effort · Claude Ultra',
    ' ▝▝   ▝▝   ~\\projects\\demo',
    '',
    '',
    '❯ /rename Build the login form',
    '  ⎿  Session renamed to: Build the login form',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '                                                                                  ● high · /effort',
    '──────────────────────────────────────────────────────────────────────────── Build the login form ─',
    '❯',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    '  demo main Opus 5.5',
    '  ⏸ manual mode on · ← for agents'
  ]
}

export const BLOCKED_QUESTION_NAMED: Fixture = {
  title: '✳ Build the login form',
  lines: [
    '',
    ' ▐▛███▛█   Claude Code v2.1.319',
    '▝▜██████▀  Opus 5.5 with high effort · Claude Ultra',
    ' ▝▝   ▝▝   ~\\projects\\demo',
    '',
    '',
    '❯ /rename Build the login form',
    '  ⎿  Session renamed to: Build the login form',
    '',
    '❯ Use the AskUserQuestion tool to ask me which tyre compound to start on: Soft, Medium or Hard.',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    ' ☐ Compound',
    '',
    'Which tyre compound do you want to start on?',
    '',
    '❯ 1. Soft',
    '     Fastest over a lap, but wears out quickest',
    '  2. Medium',
    '     A balance of pace and durability',
    '  3. Hard',
    '     Slowest over a lap, but lasts longest',
    '  4. Type something.',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    '  5. Chat about this',
    '',
    'Enter to select · ↑/↓ to navigate · Esc to cancel',
    '',
    '',
    '',
    '──────────────────────────────────────────────────────────────────────────── Build the login form ─'
  ]
}

export const BLOCKED_PERMISSION_NAMED: Fixture = {
  title: '✳ Build the login form',
  lines: [
    ' ▐▛███▛█   Claude Code v2.1.319',
    '▝▜██████▀  Opus 5.5 with high effort · Claude Ultra',
    ' ▝▝   ▝▝   ~\\projects\\demo',
    '',
    '',
    '❯ /rename Build the login form',
    '  ⎿  Session renamed to: Build the login form',
    '',
    '❯ Run this exact shell command with the Bash tool, using no other tool: node -e "console.log(42)"',
    '',
    '● Printing 42 using Node',
    '  ⎿  $ node -e "console.log(42)"',
    '',
    '────────────────────────────────────────────────────────────────────────────────────────────────────',
    ' Bash command',
    ' Tip: auto mode handles these prompts for you — choose "switch to auto mode" below',
    ' Print 42 using Node',
    '╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌',
    ' node -e "console.log(42)"',
    '╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌',
    ' This command requires approval',
    '',
    ' Do you want to proceed?',
    ' ❯ 1. Yes',
    '   2. Yes, and don’t ask again for: node *',
    '   3. Yes, and switch to auto mode · auto mode handles these prompts for you',
    '   4. No',
    '',
    ' Esc to cancel · Tab to amend',
    '──────────────────────────────────────────────────────────────────────────── Build the login form ─'
  ]
}
