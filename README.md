<img alt="" src="images/arc-icon-128.png" width="128" height="128">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-logo-dark.svg">
  <img alt="agent race control" src="images/arc-logo-light.svg" width="540">
</picture>

A minimal terminal cockpit for coding agents on native Windows, with macOS in progress. One window and one taskbar icon hold every [Claude Code](https://code.claude.com) session, every [Codex](https://developers.openai.com/codex/cli) session and every plain shell you run alongside them.

It's modelled on the **F1 timing tower**: a column of coloured entries, each with a name and a live status, that tells you the state of the whole race at a glance. Click one to go on board.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-hero-dark.png">
  <img alt="The timing tower on the left, listing sessions by repo and worktree with their status dots, and a Claude Code terminal on the right" src="images/arc-hero-light.png">
</picture>

**[Download the latest release](https://github.com/C4RL05/agent-race-control/releases/latest)** · **[Read the user guide](docs/user-guide.md)**

## The real CLI, unmodified

Every agent is the **unmodified CLI in a real pseudo-terminal** (node-pty: ConPTY on Windows, a real pty on a Mac). There's no SDK, no wrapper and no reimplementation, so everything the terminal has works by construction: rewind, `/btw`, agent view, remote control, resume, plan mode, MCP, hooks.

If it works in your terminal (Windows Terminal, or Terminal.app on a Mac), it works here. Codex follows the same rule with an even shorter spawn line.

## What you get

- [**A status dot on every session**](#read-the-whole-race-at-a-glance), so you can see who's working and who needs you.
- [**Cards for each repo and worktree**](#one-card-per-repo-one-worktree-per-feature), including a Claude session in a fresh worktree in one click.
- [**A readable Preview of every conversation**](#read-the-conversation), with Find and Clear.
- [**A Links tab**](#find-every-link) that gathers every URL and file a session mentions, ready to click.
- [**Themes**](#make-it-yours) for the Preview and the terminal and interface fonts, with an editor for making your own.
- [**An archive**](#keep-the-tower-tidy) for sessions you're done looking at but not done with.
- **Resume across restarts.** Sessions come back with their conversations, and each one starts when you first select it, so a full tower still opens quickly.
- **Keep awake.** While the app is open the machine doesn't idle-sleep, so agents keep working over lunch.
- **Auto-update.** The installed app updates itself, and never restarts on its own.

## Install

Get either build from the [latest release](https://github.com/C4RL05/agent-race-control/releases/latest):

| Build | File | Notes |
|---|---|---|
| **Setup** (recommended) | `Agent-Race-Control-Setup-<version>.exe` | One-click, per-user install: no admin prompt, a Start Menu entry and a real uninstaller. Updates itself. |
| **Portable** | `Agent Race Control Portable <version>.exe` | Nothing to install: it self-extracts and runs. It doesn't update itself. |

Both are unsigned, so expect a SmartScreen warning on first run (More info → Run anyway).

**You'll need:**

- Windows 10 1809 or later (for ConPTY)
- [Git for Windows](https://gitforwindows.org/), for Git Bash, which the app finds on its own
- [Claude Code](https://code.claude.com/docs/en/quickstart) on your PATH, and [Codex](https://developers.openai.com/codex/cli) too if you want Codex rows

There's no macOS download yet. See [macOS](#macos).

### Updates

The Setup build checks GitHub at launch and every 6 hours, and downloads new versions in the background. When one is ready, an update button appears beside Settings. Choose **Restart now** to apply it, or carry on working and it installs when you next quit.

The app never restarts by itself, because a restart would stop your running agents. Turn updates off under Settings → Power → *Update automatically*.

## Read the whole race at a glance

Each row's dot is a traffic light from *your* point of view:

| Dot | Meaning |
|---|---|
| 🔴 | Running: the agent is busy |
| 🟠 pulsing | Waiting for you: a permission prompt or a question |
| 🟠 steady | Delegating: the turn is over but subagents are still working (Hooks + poll only) |
| 🟢 | Idle at the prompt: your turn |
| ⚪ | A live shell |
| Grey | Restored but not started yet: select it to start it |
| Faded | The process exited |
| Ring | Same colours, hollow: the session is archived |

Click a dot to flag the session TODO, a "come back to this one" marker that clears itself when the status next changes colour.

**How the dot gets its colour** is a choice on Claude rows, under Settings → Status → *Detection*:

- **Screen** (the default) reads the session's own screen: its spinner, prompt box and any open dialog.
- **Hooks + poll** uses Claude Code's turn-boundary hooks, with `claude agents --json` as a once-a-second green floor.
- **Program status** uses the state Claude Code reports about itself (OSC 7501, Claude Code 2.1.296 or later).

Codex rows always read the screen, because their terminal title already carries all three states.

## One card per repo, one worktree per feature

Sessions group into cards by where they run, each with its own team colour, and a new card lands at the top of the tower. Plain folders get a simple card. A git repo gathers all its worktrees under one card, with a row per branch showing uncommitted changes (●) and commits ahead of or behind its base (↑ ↓).

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/arc-worktrees-dark.png">
    <img alt="A repo card with a row per worktree branch, status markers, and one worktree's archive" src="images/arc-worktrees-light.png" width="380">
  </picture>
  &nbsp;&nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/arc-worktree-new-dark.png">
    <img alt="Naming a new worktree from the repo card" src="images/arc-worktree-new-light.png" width="380">
  </picture>
</p>

The card's new-worktree button asks for a name and spawns `claude --worktree <name>`. Claude Code does the git: it creates `.claude/worktrees/<name>/` on a branch `worktree-<name>`, and when you `/exit` with nothing pending it removes the worktree again. The branch survives, so delete it after merging. The app itself never creates or removes anything in your repos.

Worth setting up per repo:

- Add `.claude/worktrees/` to `.gitignore`.
- List env files (`.env`…) in a [`.worktreeinclude`](https://code.claude.com/docs/en/worktrees) so new worktrees get copies.
- A worktree is a bare checkout, so make `npm install` your first prompt, or automate it with a personal `WorktreeCreate` hook.
- Run plain `claude` once in a new repo first, because worktrees need the trust dialog accepted.

## Work with a session

An agent row has tabs above its pane:

| Tab | What it's for | Claude | Codex |
|---|---|---|---|
| **Terminal** | The real CLI | ✓ | ✓ |
| **Preview** | The conversation, rendered | ✓ | ✓ |
| **Links** | Every URL and file the conversation mentions | ✓ | ✓ |
| **Session** | The numbers behind the dot, copyable into a bug report | ✓ | |
| **Notes** | A plain-text scratchpad that lives and dies with the row | ✓ | ✓ |

A shell row is just a terminal, for dev servers, builds and git: Git Bash on Windows, your login shell on a Mac.

### Read the conversation

The Preview renders the conversation as markdown (headers, tables, bullets, code) from the transcript the CLI writes. It only observes: nothing is injected, and the terminal's byte stream is untouched.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-preview-dark.png">
  <img alt="The Preview tab showing a conversation rendered as markdown, with Find and Clear at the end of the tab row" src="images/arc-preview-light.png">
</picture>

- It follows the conversation live, and flips to and from the terminal instantly.
- It drops tool noise but keeps the code the agent writes. A written or edited file arrives as a folded tab carrying its name, and unfolds to the listing or a tinted `+/-` diff.
- **Find** (`Ctrl+F`) searches what's shown, and opens a folded file when you step onto a match inside it.
- **Clear** hides everything so far and shows only what comes next. **Show all** brings the rest back.
- A compaction shows as a folded divider, not as a prompt you never wrote.

### Find every link

The Links tab lists every web address and local path mentioned in your prompts and the agent's replies, newest first, each with the line it came from. It only observes, like the Preview.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-links-dark.png">
  <img alt="The Links tab: web links and files in two sections, each with the sentence that mentioned it" src="images/arc-links-light.png">
</picture>

- Click a web link to open it in your browser, a file to open it, or a folder to open that folder. The folder button beside a file shows it in its folder.
- A local path only appears if it exists. Relative paths are read against the session's directory.
- A target mentioned several times is one row, showing its latest mention and a count.
- Clicking a file type that can run code, like `.bat` or `.js`, shows it in its folder instead of running it. Network paths are ignored and never touched.

### Keep the tower tidy

Right-click a row for its menu:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-session-menu-dark.png">
  <img alt="A session row's context menu" src="images/arc-session-menu-light.png" width="360">
</picture>

- **Archive** files a session out of the way instead of closing it. It keeps running and reporting, and its dot becomes a ring. Each worktree has its own foldable archive under its rows, and you can drag rows across the divider in either direction. *Archive all sessions below* does the same for the rest of that worktree's list.
- **Relaunch** gives you the same conversation in a fresh process, with the row in the same place. It's for when the CLI updated under you or the TUI wedged.
- **Apply folder color** types `/color <name>` for you, so Claude's agent view matches the tower.
- **Rename** on a Claude row types `/rename` at the idle prompt, so the tower and Claude agree. On shells and Codex rows it's a local label.

Everything else in the tower is direct: drag to reorder cards and rows, click a card's name to fold it, and use the filter bar to search by name, title or path, or narrow by session type.

## Make it yours

A theme sets how the Preview reads, plus the terminal and interface fonts. Pick one of the 23 built-ins, or open the editor to tune type, prompt style (14 treatments) and code colours against a live sample. Editing a built-in makes your own copy, and themes travel as text through **Export** and **Import** on the clipboard.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-theme-editor-dark.png">
  <img alt="The full-window theme editor: a grid of themes on the left, a sample conversation on the right" src="images/arc-theme-editor-light.png">
</picture>

Everything else lives in one Settings panel: GitHub Light, Dark or System, card colours, the status dot and its detection, Keep awake and updates. All of it applies to the app's own chrome. The CLI renders untouched.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/arc-settings-dark.png">
  <img alt="The Settings panel" src="images/arc-settings-light.png" width="420">
</picture>

## Keyboard and mouse

The shortcuts follow Windows Terminal, so there's nothing new to learn, and every other keystroke goes straight to the terminal.

| Input | Action |
|---|---|
| `Ctrl+Shift+C` / `Ctrl+Shift+V` | Copy / paste in the terminal |
| Right-click in the terminal | Copy the selection, otherwise paste |
| Drop a file on the terminal | Paste its quoted path |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Zoom the whole window |
| `Ctrl+wheel` over a pane | Zoom just that pane |
| `Ctrl+F` on the Preview | Find in the conversation |

On a Mac, copy, paste, window zoom and Find use `Cmd`: `Cmd+C`, `Cmd+V`, `Cmd+=` and `Cmd+F`.

## macOS

macOS runs from source, and it isn't finished. There's no packaged `.app`, so [build from source](#build-from-source).

- **Measured on a Mac (macOS 26, arm64):** Claude and shell rows come up in a real PTY using your login shell (`$SHELL`), and the tower and repo cards work.
- **Written but not yet confirmed on a Mac:** the application menu and the `Cmd` shortcuts.
- **Untested:** Codex rows.
- **Still missing:** a packaging target and native Mac font stacks.

## Build from source

Requires Node.js 22 or later.

```bash
npm install
npm run dev        # development, with hot reload

npm run build
npm run preview    # production build

npm run dist       # Windows installer and portable exe, into dist/
                   # Windows only: there's no macOS packaging target yet
```

## Your data

Everything lives in one human-readable JSON file: sessions, groups, appearance, zoom and tower width. There's no database. Delete it to start fresh.

- Windows: `%APPDATA%\Agent Race Control\state.json`
- macOS: `~/Library/Application Support/Agent Race Control/state.json`

The app never writes to your `~/.claude/settings.json`; hooks are passed per session at spawn. Its only network call of its own is the update check, which goes to GitHub.

## More

- **[User guide](docs/user-guide.md):** every feature, with screenshots.
- **[Design record](docs/agent-race-control-kickoff.md):** every decision, constraint and verified gotcha. The short version is that minimalism is a hard requirement, and Claude Code purity is the reason this exists.

## License

[MIT](LICENSE)
