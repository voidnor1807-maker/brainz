# Wiki intake interview

A dormant, resumable interview for filling the biggest gaps in the wiki.
It sits idle until activated. When run, a Claude session grills the wiki
owner question-by-question, then folds the answers into `wiki/` using the
ingestion workflow in `CLAUDE.md`.

---

## How to activate (instructions for a future Claude session)

**Trigger:** the owner says something like *"activate the interview"*,
*"run the interview"*, or *"grill me"*. When they do, read this whole
file, then start the interview from the first `[ ]` unanswered question
in priority order (see the Progress log at the bottom — resume, don't
restart).

**Do NOT** dump the question list at them. Run it live, one at a time.

### Grill protocol

1. **One question at a time.** Ask it, wait, then react to the answer
   before moving on. Never paste a batch.
2. **Grill — don't just collect.** If an answer is vague, generic, or
   dodges ("it's for learning", "just a side project"), push back and
   ask for specifics: a concrete example, a number, a date, a real
   reason, a "why that and not the obvious alternative". Aim for the
   thing behind the first answer.
3. **Follow the thread.** A good answer often exposes a better question
   than the scripted one — ask it. The script is a floor, not a ceiling.
4. **Reflect back.** Before closing a topic, say the answer back in one
   line and let them correct it. Capture their correction, not your
   paraphrase.
5. **Stay in their voice.** Record what they actually said (reasons, not
   your rationalizations). If they say "no idea" or "no real reason",
   that's a valid, valuable answer — log it as-is, don't invent one.
6. **One topic per sitting is fine.** This is resumable. Don't rush all
   sections in one go if they're flagging.

### After each section (ingest, don't hoard)

Once a section's questions are answered, immediately apply the
`CLAUDE.md` ingestion workflow before moving to the next section:

- Update or create the relevant subnode page(s) under `wiki/pages/`.
- Update the parent hub's bullet list if a new subnode was added.
- Add honest cross-links only.
- Append/extend a dated entry under the **Sessions** hub summarizing
  what was learned and what changed.
- If an answer contradicts an existing page, use the
  `## Contradiction flagged` protocol — don't silently overwrite.
- Then tick the questions off in the Progress log below.

### Special action — Engineering checklist

Don't try to reconstruct a standards document from conversation. Ask the
owner to drop their real `engineering-checklist.md` / standards file into
`raw/`, then ingest that file directly. The verbal questions in §1 are
only for the *why* around it, not a substitute for the source.

---

## Sections & questions

Priority order: §1 and §2 first (the wiki is empty/placeholder there),
then §3, then §4. These are starter questions — replace or extend them to
match what your own wiki is missing.

### §1 — Engineering checklist & workflow

1. Where's your actual `engineering-checklist.md` / standards file? (Get
   it into `raw/` and ingest the file itself.)
2. What are the non-negotiable rules on every project — the ones you'd
   never ship without? (auth, RLS, error handling, testing gate, …)
3. What's your "definition of done" before anything ships?
4. What workflow or methodology do you run projects through, and why?
5. What tools sit in your workflow, and when do you reach for each?
6. Where does the AI assistant end and your own hands-on coding begin?

### §2 — Person

7. What do you do day-to-day — student, freelancer, employed, founder?
8. How did you get into building? What was the path?
9. What are you aiming at — next 6–12 months, and longer term?
10. Where are you based, and how does that shape what you build?
11. Honestly — what are your real strengths vs. the parts you lean on
    the assistant for?
12. Beyond formal education: self-taught areas, courses, communities?
13. How do you decide what to build next — problems you hit, market
    gaps, curiosity?

### §3 — Projects: the "why / who"

For each project, ask:

14. Who's it for, and is it live yet — real users, or pre-launch?
15. What triggered building it — a real pain you hit?
16. Is it a business you intend to run, or a portfolio/learning build?
17. What's the biggest unresolved technical decision still open in it?

### §4 — Skills & stack

18. Any tool/language you use regularly that isn't yet a page? (git host,
    CI, design tools, deploy target?)
19. Anything you've deliberately *rejected*, and why? (high-signal for
    future sessions)

---

## Progress log

Tick each as it's captured *and ingested*. Resume from the first `[ ]`.

- [ ] Q1  engineering-checklist file into `raw/`
- [ ] Q2  non-negotiable rules
- [ ] Q3  definition of done
- [ ] Q4  workflow / methodology
- [ ] Q5  tools in the workflow
- [ ] Q6  assistant vs. hands-on boundary
- [ ] Q7  day-to-day / income
- [ ] Q8  path into building
- [ ] Q9  goals
- [ ] Q10 location & market read
- [ ] Q11 strengths vs. assistant
- [ ] Q12 self-taught areas
- [ ] Q13 how you pick what to build
- [ ] Q14 projects — who for / live yet
- [ ] Q15 projects — what triggered it
- [ ] Q16 projects — business or portfolio
- [ ] Q17 projects — open technical decisions
- [ ] Q18 missing tools/stack pages
- [ ] Q19 deliberately rejected tools

*Not yet run.*
