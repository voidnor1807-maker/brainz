---
name: lint-me
description: Health-check the brainz personal LLM wiki before a demo — finds orphaned subnodes, broken [[wikilinks]], stale active pages, and hub bloat. Deterministic script, no guessing. Use when the user runs /lint-me, says "lint the wiki/brain", or asks to check the vault before a demo.
disable-model-invocation: true
allowed-tools: Bash(node:*), Read, Edit
---

# Lint the brainz wiki

Run the deterministic linter, then help fix anything it flags.

## Step 1 — run the check

```
node .claude/scripts/lint-wiki.mjs
```

Run it from the project root. The script reads `wiki/pages/`, `wiki/hubs/`,
and `wiki/index.md` and reports four categories. Exit code 1 means there is at
least one **error** (orphan or broken link); exit 0 means errors are clear
(warnings may still exist).

## Step 2 — read the report to the user, grouped by severity

- **FAIL — Orphaned subnodes**: a page with no `hub:` field, or whose hub
  doesn't link back to it. These fragment the graph. Fix before any demo.
- **FAIL — Broken wikilinks**: `[[link]]` pointing at a file that doesn't
  exist. Either the target page is missing or the link is misspelled — and
  remember links resolve by **filename**, not by `#` heading.
- **WARN — Stale active pages**: `status: active` not updated in 30+ days.
  Flag for review; never auto-archive (per CLAUDE.md).
- **WARN — Hub bloat**: a hub with >12 subnodes. Propose splitting it before
  it stops reading cleanly on the graph — ask the user first.

## Step 3 — offer to fix, don't silently rewrite

For each error, propose the specific fix (add the missing `hub:` field, add
the missing bullet to the hub, correct the link target, or create the missing
page). Apply fixes only after the user confirms. For warnings, just surface
them — the user decides.

Re-run Step 1 after fixes to confirm CLEAN.
