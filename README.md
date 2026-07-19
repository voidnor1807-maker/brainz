# BRAINZ

A scaffold for a **personal LLM wiki** — a living knowledge base about you that
any Claude Code session can read to get real context instantly, instead of you
re-explaining yourself every time.

It is two things working together:

1. **A structured Obsidian vault** built on Andrej Karpathy's LLM-wiki pattern
   (raw sources → compiled, cross-linked pages), with an explicit
   *hub-and-subnode* schema so the graph view reads as clean clusters rather
   than a hairball.
2. **A local dashboard** that makes the vault operable — a live 3-D graph of the
   whole wiki, a Claude-powered Ask that answers from your own pages with
   citations, and one-click maintenance workflows (lint, ingest, log a session).

> **This repository is the empty scaffold.** The wiki it produces is personal by
> definition, so no content ships here — the hubs are empty, `wiki/pages/` and
> `raw/` are gitignored, and the interview's progress log is reset. You fill it
> with your own material.

## What it does

- **Ingests raw sources into structure.** Drop a CV, a project write-up, or
  session notes into `raw/`, run `/ingest-me`, and Claude folds it into the
  right hub as a properly-linked subnode — updating existing pages rather than
  spawning duplicates.
- **Keeps the graph clean by rule, not by luck.** Exactly five content hubs,
  one hub per subnode, filename-matched wikilinks, honest cross-links only. A
  deterministic linter enforces it.
- **Answers questions about you, with citations.** Ask the dashboard something
  and Claude reads the relevant pages in full and cites which ones the answer
  came from — and says so plainly when the wiki doesn't know.
- **Compounds over time.** Nearly every ingestion appends a dated Sessions
  entry, so the wiki records its own growth.
- **Costs nothing extra.** The dashboard shells out to your existing Claude Code
  login. No API key.

## Tech stack

| Piece | Stack |
|---|---|
| Knowledge base | Plain Markdown + YAML frontmatter, Obsidian-compatible `[[wikilinks]]` |
| Dashboard server | Node.js + Express (single `server.js`), no database |
| Dashboard UI | Vanilla JS + custom canvas renderer (no graph library), CSS |
| AI layer | Claude Code headless (`claude -p`, `--output-format stream-json`) |
| Linter | Node ESM script, zero dependencies |
| Launcher | VBScript (Windows) — starts the server hidden, opens a chromeless window |

## Requirements

- **[Node.js](https://nodejs.org) 18+** — for the dashboard and the linter.
- **[Claude Code](https://claude.com/claude-code)**, installed and logged in.
  The dashboard shells out to the `claude` binary and reuses that login, so it
  must be on your `PATH`.
- **[Obsidian](https://obsidian.md)** *(optional)* — for the graph view and
  editing. The vault is plain Markdown, so any editor works.
- The double-click launcher (`BRAINZ.vbs`) is **Windows-only**. On macOS/Linux,
  start the dashboard with `npm start` instead — everything else is portable.

## Setup

```bash
git clone <your-fork-url> brainz
cd brainz

cd dashboard
npm install
cd ..
```

Then open the project root in **Claude Code**. The root `CLAUDE.md` is the
agent's operating manual — it already knows the schema, the hub rules, and the
ingestion workflow, so you don't need to explain any of it.

*(Optional)* Open the project root as an **Obsidian vault** to get the graph
view.

## Run

### The dashboard

```bash
cd dashboard
npm start
```

Then open <http://127.0.0.1:4317>.

On Windows you can instead **double-click `BRAINZ.vbs`** — it starts the server
hidden (no terminal window) and opens the dashboard as a chromeless maximized
app window. Run **`Stop BRAINZ.cmd`** to shut the server down.

Configuration, both optional:

- `BRAINZ_PORT` — port to bind, default `4317`
- `BRAINZ_MODEL` — force a model (e.g. `sonnet`); defaults to your logged-in one

### The wiki workflows

From a Claude Code session in the project root:

| Command | What it does |
|---|---|
| `/ingest-me [file]` | Fold a `raw/` source into the wiki as a linked subnode + Sessions entry |
| `/ask-me [question]` | Answer from the wiki, reading the relevant pages in full and citing them |
| `/lint-me` | Health-check the vault, then help fix what it flags |
| `/grill` | Run the resumable intake interview in `interview.md` to fill gaps |

The linter also runs standalone, with no Claude involved:

```bash
node .claude/scripts/lint-wiki.mjs
```

Exit code `1` means at least one error (an orphaned subnode or a broken link);
`0` means errors are clear, though warnings may remain.

## Filling it with your own content

1. **Drop a source in `raw/`.** A CV, an engineering-standards file, a short
   write-up of a project — see `raw/README.md`. Files here are immutable ground
   truth and are never edited.
2. **Run `/ingest-me`.** It picks the hub, creates or updates the subnode, adds
   honest cross-links, updates the hub's bullet list, and appends a dated
   Sessions entry.
3. **Run `/lint-me`** before you rely on it or demo it.
4. **Run `/grill`** when you want to fill the gaps conversationally instead —
   it interviews you one question at a time and ingests as it goes.

Repeat. The Sessions hub is the compounding engine: it grows with every
ingestion and is what makes the wiki visibly alive.

## Repository layout

```
CLAUDE.md                    agent operating manual — schema, hub rules, ingestion workflow
interview.md                 resumable intake interview (progress log reset)
.claude/skills/              /ingest-me, /ask-me, /lint-me, /grill
.claude/scripts/             deterministic wiki linter
wiki/index.md                root map, links the five hubs
wiki/hubs/                   the five content hubs + the operational Tasks hub (empty)
wiki/pages/                  your subnodes land here (gitignored)
raw/                         your immutable source material (gitignored)
dashboard/                   Express server + canvas-nebula UI
BRAINZ.vbs / Stop BRAINZ.cmd Windows launcher and stopper
```

## A note on privacy

The whole point of this system is to accumulate detailed personal context, which
makes the resulting vault genuinely sensitive — it is designed to know your
background, your work, and how you think.

`raw/` and `wiki/pages/` are gitignored by default for exactly that reason.
Before you push a vault built from this scaffold anywhere public, check what is
actually staged (`git status`, `git diff --cached`) rather than trusting the
ignore rules alone. The hub files, `interview.md`'s progress log, and
`wiki/hubs/Tasks.md` are all tracked and will happily accumulate personal
details as you use the system.

The dashboard binds to `127.0.0.1` and runs Claude with
`--permission-mode bypassPermissions`, so it is safe as a local tool and should
never be exposed to a network.
