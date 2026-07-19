# BRAINZ — command center for the wiki

A single local dashboard that turns the Obsidian LLM-wiki into an operable
system: **see** the whole brain as a live graph, **ask** it questions answered
by Claude straight from the wiki, and **run** the wiki's own maintenance
workflows — all from one screen.

It drives **Claude Code headless** (`claude -p`) using your existing terminal
login, so there is **no API key** and no extra cost beyond your normal Claude
subscription. It runs **entirely on your machine** (binds to `127.0.0.1`) — it
is not, and cannot be, deployed publicly, because it reuses your local Claude
auth.

## Run it

```bash
cd dashboard
npm install        # first time only
npm start          # → http://127.0.0.1:4317
```

Open the URL. That's it. You must be logged into Claude Code in your terminal
(the same login you already use); the dashboard shells out to it.

The UI is a "logic-terminal" HUD: a glowing particle **nebula** of the whole
wiki at the centre (a custom canvas renderer — no graph library) in a single
hue that **cycles slowly through the palette** (the whole app recolors in
sync), wrapped in thin monospace chrome.

## What each part does

- **Nebula (centre)** — every hub + subnode as a point in a 3-D cloud, ambient
  "dust" for density, one cycling hue. It's **still by default** and drifts only
  after ~15s of no interaction. Drag to rotate, scroll to zoom. Hover/click a
  node to label it, open its page, and light its connections. Pure data — zero
  Claude calls, so it never fails on stage.
- **Commands (left, collapsible)** — the wiki's real `CLAUDE.md` workflows:
  - **Lint** — orphans, broken links, stale pages (read-only report).
  - **Ingest** — fold a `raw/` file into the wiki following the ingestion flow.
  - **Log a session** — append a dated Sessions entry from a short summary.
- **Ask dock (bottom)** — type a question; Claude reads the wiki itself and
  answers with citations, streaming into a **minimizable console** above.
  Whitelisted to **read-only** tools (`Read, Grep, Glob`) — Ask can never
  modify the wiki.
- **Hero readout (bottom)** — live node count; morphs to a node's name + link
  count when you focus one.
- **Reader (right overlay)** — the rendered page for the selected node, with
  clickable `[[wikilinks]]` that jump the nebula.

Deep-links: `?node=SomePage` opens a page; `?hue=185` locks a colour (omit to
cycle).

## How it works

`server.js` (Node + Express, one file) parses the wiki markdown on boot into a
graph model + page map, watches the folder so the graph stays live as pages
change, and exposes four endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /api/graph` | nodes + edges + stats |
| `GET /api/page?name=X` | rendered page HTML |
| `POST /api/ask` | streams a Claude answer (read-only tools) |
| `POST /api/action/:name` | streams `lint` / `ingest` / `session` |

Ask/Action prompts are fed to `claude` over **stdin** (no shell-quoting, no
arg-length limit) with `cwd` set to the repo root, so Claude auto-discovers
`CLAUDE.md` and reads the wiki the same way a normal session would. Output is
`--output-format stream-json`, parsed line-by-line and relayed to the browser
as newline-delimited JSON.

## Config (env vars, all optional)

- `BRAINZ_PORT` — default `4317`
- `BRAINZ_MODEL` — force a model (e.g. `sonnet`); default = your logged-in model

## Security notes

- Localhost only. The Claude child runs with `--permission-mode
  bypassPermissions` so a live demo never blocks on a prompt — acceptable
  because it's your own machine driving your own wiki. **Ask** is additionally
  locked to read-only tools; only **Actions** can write, and only inside the
  repo.
- `raw/` is never edited (the ingest prompt enforces read-from-raw only, and
  passes `path.basename` so a filename can't escape the folder).
