# raw/

Drop immutable source material here. Never edit files once they're in —
this folder is ground truth; `wiki/` is what gets derived from it.

Good first sources:

- Your CV
- Your `engineering-checklist.md` / standards file
- A short write-up per project (what it does, stack, current state)
- Any exported notes or chat summaries about how you like to work

Text, markdown, and PDFs all work. Once a few files are in here, point
Claude Code at this folder with the root `CLAUDE.md` and let it run the
ingestion workflow — or just run `/ingest-me`.

> **Note:** this folder is where your personal data lives. If you publish
> your vault, keep `raw/` (and `wiki/pages/`) out of the commit — see the
> `.gitignore` note in the root `README.md`.
