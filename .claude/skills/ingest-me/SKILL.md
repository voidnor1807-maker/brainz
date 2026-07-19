---
name: ingest-me
description: Ingest a new source from the brainz raw/ folder into the personal LLM wiki as a structured hub-and-subnode page, with a Sessions log entry and cross-links. Enforces the filename discipline and contradiction-flagging rules. Use when the user runs /ingest-me, drops a file in raw/ and says "ingest it/this/all", or asks to fold a source into the wiki.
disable-model-invocation: true
argument-hint: "[raw file name, defaults to newest in raw/]"
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(node:*)
---

# Ingest a raw source into the brainz wiki

Turn a file in `raw/` into a clean node in the hub-and-subnode graph. The
whole point is that the graph stays a set of clean clusters, not a hairball —
follow these rules exactly. This encodes the ingestion workflow from
`CLAUDE.md`; if that file and this skill ever disagree, `CLAUDE.md` wins.

## Step 0 — pick the source

Use `$ARGUMENTS` if given, else the newest file in `raw/`. Read it in full.
Never edit anything in `raw/` — it is immutable ground truth.

## Step 1 — decide the primary hub

Which ONE of the five hubs is this mainly about? Person / Projects /
Skills & stack / Preferences & standards / Sessions. A subnode belongs to
exactly one hub (its `hub:` field). It may cross-link to subnodes under other
hubs, but only for relationships that are actually true.

## Step 2 — create or update the subnode (never duplicate)

Search `wiki/pages/` first. If a page for this entity already exists, UPDATE
it — do not create a second one. If new, create `wiki/pages/<Name>.md`.

**Filename discipline (this is what breaks graphs):** name the file exactly
what you will link to it as — `[[wikilinks]]` resolve by filename, not by the
`#` heading. "Example" must live in `Example.md`, linked as `[[Example]]`,
character for character including spaces and punctuation. A mismatch silently
spawns a phantom node.

Every page starts with the frontmatter schema:

```yaml
---
type: subnode
hub: [[Projects]]          # the ONE primary hub
tags: [project, web, active]
created: 2026-01-01
updated: 2026-01-01
status: active | done | idea
---
```

Keep content on the subnode, not the hub. Add only honest cross-links to the
Skill/Session/Project subnodes it genuinely relates to — three true links beat
fifteen forced ones.

## Step 3 — update the hub's bullet list

If you created a new subnode, add a one-line bullet linking to it under the
right hub in `wiki/hubs/`. Hubs only ever link out; they hold no content and
never link hub-to-hub.

## Step 4 — contradiction check

If the new source contradicts an existing page, do NOT silently overwrite. Add
a `## Contradiction flagged` section at the top of that page showing both
versions with dates, and ask the user which is current.

## Step 5 — append a Sessions entry

Create `wiki/pages/<YYYY-MM-DD> — <short title>.md` (a subnode with
`hub: [[Sessions]]`) summarizing what changed and why, and add its bullet to
`wiki/hubs/Sessions.md`. Cross-link it to the subnodes touched. Sessions is the
compounding engine — nearly every ingestion should produce or update one.

## Step 6 — lint

Run `/lint-me` (or `node .claude/scripts/lint-wiki.mjs`) to confirm no
orphans, broken links, or bloat were introduced. Report a short summary of
what you added and the lint result.
