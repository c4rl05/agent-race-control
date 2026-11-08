<script lang="ts">
  import { previewItems } from './sessions.svelte'
  import {
    buildRows,
    extractMentions,
    localLabel,
    webLabel,
    type LinkRow,
    type LocalTarget
  } from './links'

  // The Links tab: every web and local link the conversation mentions, each with
  // the line it came from. A view of the same item cache the Preview reads, so
  // mounting arms the same tail and only one of the two is ever mounted.
  // Observation only — nothing here can write to the session.
  let {
    sessionId,
    cwd,
    kind = 'claude',
    agentLabel
  }: {
    sessionId: string
    cwd: string
    kind?: 'claude' | 'codex'
    agentLabel: string
  } = $props()

  const foldCase = window.arc.platform !== 'linux'

  $effect(() => {
    const id = sessionId
    window.arc.transcript.watch(id, cwd, kind)
    return () => window.arc.transcript.unwatch(id)
  })

  const mentions = $derived(extractMentions(previewItems[sessionId] ?? []))

  // Main decides which local candidates are real (main/links.ts). Debounced: the
  // first read of a long transcript arrives in batches, and each is a new list.
  let checked = $state.raw<Record<string, LocalTarget | null>>({})
  let settled = false
  $effect(() => {
    const raws = [...new Set(mentions.filter((m) => m.kind === 'local').map((m) => m.target))]
    const dir = cwd
    let live = true
    const timer = setTimeout(
      () => {
        settled = true
        void window.arc.links.check(dir, raws).then((result) => {
          if (live) checked = result
        })
      },
      settled ? 400 : 0
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  })

  const rows = $derived(buildRows(mentions, checked, foldCase))

  function kindIcon(row: LinkRow): string {
    if (!row.local) return 'language'
    if (row.local.isDir) return 'folder'
    return row.local.runnable ? 'terminal' : 'description'
  }
</script>

{#snippet context(row: LinkRow)}
  <p class="context">
    <span class="who">{row.mention.who === 'user' ? 'You' : agentLabel}</span>
    {row.mention.before}<span class="hit">{row.mention.shown}</span>{row.mention.after}
  </p>
{/snippet}

{#snippet title(label: { name: string; rest: string })}
  <span class="name">{label.name}</span>{#if label.rest}<span class="rest">{label.rest}</span>{/if}
{/snippet}

{#snippet count(row: LinkRow)}
  {#if row.count > 1}
    <span class="count" title={`Mentioned ${row.count} times; this is the latest`}
      >×{row.count}</span
    >
  {/if}
{/snippet}

<div class="links">
  {#if rows.web.length === 0 && rows.files.length === 0}
    <div class="empty">No links yet.</div>
  {:else}
    <div class="link-list">
      {#if rows.web.length}
        <section>
          <h2>Web <span class="total">{rows.web.length}</span></h2>
          {#each rows.web as row (row.key)}
            <article class="link">
              <span class="material-symbols-outlined icon">{kindIcon(row)}</span>
              <div class="body">
                <div class="head">
                  <a
                    class="title"
                    href={row.target}
                    target="_blank"
                    rel="noreferrer"
                    title={row.target}
                  >
                    {@render title(webLabel(row.target))}
                  </a>
                  {@render count(row)}
                </div>
                {@render context(row)}
              </div>
            </article>
          {/each}
        </section>
      {/if}
      {#if rows.files.length}
        <section>
          <h2>Files <span class="total">{rows.files.length}</span></h2>
          {#each rows.files as row (row.key)}
            {@const local = row.local!}
            <article class="link">
              <span class="material-symbols-outlined icon">{kindIcon(row)}</span>
              <div class="body">
                <div class="head">
                  <button
                    class="title"
                    title={local.runnable
                      ? `${local.path}\nThis file type can run code, so it opens in its folder`
                      : local.path}
                    onclick={() => window.arc.links.open(cwd, row.target)}
                  >
                    {@render title(localLabel(local.path, cwd, foldCase))}
                  </button>
                  {@render count(row)}
                </div>
                {@render context(row)}
              </div>
              {#if !local.isDir}
                <button
                  class="reveal"
                  title="Show in folder"
                  aria-label="Show in folder"
                  onclick={() => window.arc.links.reveal(cwd, row.target)}
                >
                  <span class="material-symbols-outlined">folder_open</span>
                </button>
              {/if}
            </article>
          {/each}
        </section>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* Chrome, so the app's tokens and font, never the Preview theme's. */
  .links {
    height: 100%;
    overflow-y: auto;
    box-sizing: border-box;
    font-family: var(--ui-font);
    user-select: text;
  }

  /* .empty comes from App.svelte's shared :global rule */

  .link-list {
    max-width: 860px;
    padding: 6px 24px 24px;
  }

  section + section {
    margin-top: 18px;
  }

  h2 {
    margin: 12px 0 2px;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--border);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--fg-muted);
  }

  .total {
    margin-left: 4px;
    font-weight: 400;
  }

  .link {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) auto;
    column-gap: 10px;
    padding: 9px 0;
    border-bottom: 1px solid var(--border);
  }

  .icon {
    font-size: 16px;
    line-height: 20px;
    color: var(--fg-muted);
  }

  .head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  /* The name is the click target and reads as a link; the anchor and the button
     are one look. */
  .title {
    flex: 0 1 auto;
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    font-size: 13px;
    line-height: 20px;
    text-align: left;
    text-decoration: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--fg-muted);
    cursor: pointer;
  }

  .name {
    font-weight: 600;
    color: var(--accent);
  }

  .rest {
    margin-left: 6px;
  }

  .title:hover .name {
    text-decoration: underline;
  }

  .count {
    flex: none;
    font-size: 11px;
    color: var(--fg-muted);
  }

  .context {
    margin: 2px 0 0;
    font-size: 12px;
    line-height: 18px;
    color: var(--fg-muted);
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }

  .who {
    margin-right: 2px;
    font-weight: 600;
  }

  .hit {
    color: var(--fg);
  }

  .reveal {
    display: grid;
    place-items: center;
    align-self: start;
    width: 24px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: none;
    color: var(--fg-muted);
    cursor: pointer;
  }

  .reveal .material-symbols-outlined {
    font-size: 16px;
  }

  /* Hover paints with `border`, the app's hover idiom. */
  .reveal:hover {
    background: var(--border);
    color: var(--fg);
  }
</style>
