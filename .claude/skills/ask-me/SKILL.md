---
name: ask-me
description: Answer a question about the wiki owner from the brainz personal wiki, reading the relevant hubs and subnodes in full and citing the pages the answer came from. Says so plainly when the wiki doesn't have the answer instead of guessing. Use when the user runs /ask-me, or asks a question about themselves/their projects/skills/preferences expecting a wiki-grounded answer.
disable-model-invocation: true
argument-hint: "[question]"
allowed-tools: Read, Grep, Glob
---

# Ask the brainz wiki

Answer from the wiki, grounded and cited. This vault is small enough to read
directly — do not chunk-retrieve or guess.

## Step 1 — route to the right hub(s)

From the question in `$ARGUMENTS`, pick which of the five hubs are relevant:
Person, Projects, Skills & stack, Preferences & standards, Sessions. Open
those hub files in `wiki/hubs/` and follow their bullet links.

## Step 2 — read the relevant subnodes in full

Read each linked subnode page completely, plus any subnodes they cross-link to
that bear on the question. Don't answer from a snippet.

## Step 3 — answer, with citations

Give a direct answer, then cite the specific subnode page(s) it came from,
e.g. "(from [[Project name]], [[2026-01-01 — session title]])". If different
pages disagree, surface both and point at any `## Contradiction flagged`
section rather than picking silently.

## Step 4 — if the wiki doesn't have it, say so

If the answer genuinely isn't in the wiki, say that plainly — do not fill the
gap from general knowledge and present it as fact. Offer to capture it: suggest
what to drop in `raw/` and run `/ingest-me`, or point at `interview.md` (run
`/grill`) if it's a known gap.
