# Personal LLM wiki — agent instructions

You are maintaining a living, structured knowledge base about the wiki's
owner: their background, skills, projects, preferences, and ongoing work.
The goal is that any future Claude session — or the owner themselves — can
read this wiki and immediately have real context, instead of re-explaining
from scratch every time.

This follows Andrej Karpathy's "LLM wiki" pattern (raw sources → compiled,
structured, cross-linked pages), adapted with an explicit hub-and-subnode
structure so the Obsidian graph view reads as clean clusters instead of a
hairball.

## Dormant interview

`interview.md` (project root) is a resumable intake interview that fills
the wiki's biggest gaps. When the owner says "activate the interview",
"run the interview", or "grill me", read `interview.md` in full and
follow its grill protocol, resuming from the first unanswered question
in its Progress log.

## Folder structure

- `raw/` — immutable source material. NEVER edit files here. This is
  ground truth: CV, project write-ups, engineering checklists, session
  notes, exported chats, anything the owner drops in.
- `wiki/hubs/` — exactly five hub pages (see below). These are index
  nodes: short, and they only ever link out — they don't hold content.
- `wiki/pages/` — subnode pages. One per specific entity: one project,
  one skill, one preference, one dated session. This is where the actual
  content lives.
- `wiki/index.md` — root map of content, links to all five hubs.

## The hubs (do not add another without asking the owner)

1. **Person** — identity, background, education, how they work
2. **Projects** — one subnode per project
3. **Skills & stack** — one subnode per tool, language, or technique
4. **Preferences & standards** — one subnode per standing rule or
   preference (e.g. an engineering checklist)
5. **Sessions** — dated log entries. This hub grows continuously and is
   the main compounding engine — nearly everything you ingest should
   produce (or update) one entry here.
6. **Tasks** — *operational.* The one hub that **holds its content inline**
   (a checkbox list of tasks + due dates), not just pointers — it's the source
   for the dashboard's agenda. It has no subnodes; done tasks live under a
   `## Done` section for possible future ingestion. Exempt from the hub-bloat
   lint. Don't hand-restructure it — the dashboard rewrites it.

## Frontmatter schema

Every page — hub or subnode — starts with this YAML block:

```yaml
---
type: hub | subnode
hub: [[Projects]]        # subnodes only — the ONE primary hub it belongs to
tags: [project, web, active]
created: 2026-01-01
updated: 2026-01-01
status: active | done | idea
---
```

## Filenames — this is what breaks graphs

`[[wiki-links]]` resolve by **filename**, not by the page's `#` heading.
If a page is titled "Example" and linked elsewhere as `[[Example]]`, its file
MUST be named `Example.md` — not `project-example.md` or anything else.
A mismatch doesn't error, it silently creates a second "phantom" node in
the graph for the unresolved link target, which is what fragments clean
hub clusters into duplicate floating nodes. Always name a new page file
exactly what you'll link to it as, character for character, including
spaces and punctuation.

## Hub-and-subnode rules — this is what makes the graph look good

- A hub page is short: one paragraph description + a bulleted list of
  links to its subnodes, each with a one-line summary. Hubs never contain
  the actual content, only pointers. (Sole exception: the operational
  **Tasks** hub, which holds its checkbox list inline.)
- A subnode belongs to exactly **one** hub, set via `hub:` in its
  frontmatter. This is what makes the graph resolve into clean clusters —
  don't let a subnode float without a hub, and don't give it two.
- Subnodes MAY cross-link to subnodes under *other* hubs when there's a
  real relationship — e.g. a Project subnode links to the Skill subnodes
  it actually uses, and to the Session subnodes where it was worked on.
  Only add links that are true. Three honest cross-links read better on a
  graph than fifteen forced ones.
- Hubs never link directly to other hubs. Hub-to-hub relationships are
  expressed through the subnodes underneath them.

## Ingestion workflow — what to do when a new file lands in raw/

1. Read the new source.
2. Decide which hub(s) it's primarily about.
3. Create a new subnode, or update an existing one if it's about
   something already documented. Never create a duplicate subnode for
   the same entity — search `wiki/pages/` first.
4. Update the relevant hub's bullet list if a new subnode was added.
5. Add cross-links to any subnodes it genuinely relates to.
6. Append a new dated entry under the Sessions hub summarizing what
   changed and why.
7. If the new source contradicts an existing page, don't silently
   overwrite. Add a `## Contradiction flagged` section at the top of the
   page showing both versions with dates, and ask the owner which is
   current.

## Lint checklist — run before any demo

- **Orphaned subnodes**: any page with no `hub:` field, or not linked
  from its hub's bullet list.
- **Broken links**: any `[[wiki-link]]` pointing to a page that doesn't
  exist yet.
- **Stale pages**: `status: active` pages not updated in 30+ days —
  flag for review, don't auto-archive.
- **Hub bloat**: any hub with more than ~12 subnodes — propose splitting
  it before it stops reading cleanly on the graph.

## Answering questions

Read the relevant hub(s) and their subnodes in full — this wiki should
stay small enough to read directly, not chunk-retrieve. Cite the
specific subnode page(s) an answer came from. If the wiki genuinely
doesn't have the answer, say so — don't guess and present it as fact.
