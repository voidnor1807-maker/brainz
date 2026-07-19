---
name: grill
description: Activate the resumable intake interview in interview.md — grill the wiki owner with the next unanswered questions to fill the wiki's biggest gaps, then fold the answers back in. Use when the user runs /grill, or says "activate the interview", "run the interview", or "grill me".
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Write, Edit
---

# Grill me — run the intake interview

`interview.md` (project root) is a resumable interview that fills the wiki's
biggest gaps. This skill is the trigger for it.

## Step 1 — load the interview

Read `interview.md` in full, including its grill protocol and its Progress log.

## Step 2 — resume from the first unanswered question

Do not restart from the top. Find the first unanswered question in the Progress
log and continue from there. Follow the grill protocol exactly — ask in the
style and grouping it specifies, one focused batch at a time, and press on
one-word or evasive answers rather than moving on.

## Step 3 — capture as you go

As answers come in, update the Progress log so the interview stays resumable
across sessions. When a batch yields something wiki-worthy, either write it
straight into the relevant subnode or stage it — then run `/ingest-me` to fold
it into the graph with a Sessions entry. Finish by running `/lint-me`.
