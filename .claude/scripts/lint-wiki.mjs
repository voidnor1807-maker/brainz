#!/usr/bin/env node
// Deterministic health check for the brainz personal LLM wiki.
// Checks the four things from CLAUDE.md's lint checklist:
//   1. Orphaned subnodes  (no hub: field, or not linked from its hub's bullet list)
//   2. Broken [[wikilinks]] (target page/hub does not exist)
//   3. Stale pages         (status: active, updated > N days ago)
//   4. Hub bloat           (a hub with more than MAX_SUBNODES subnodes)
// No LLM involved. Run before any demo. Exit code 1 if any error-level issue found.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STALE_DAYS = 30;
const MAX_SUBNODES = 12;

// wiki root = two levels up from .claude/scripts/  -> c:\brainz\wiki
const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..', '..');
const wiki = path.join(projectRoot, 'wiki');
const pagesDir = path.join(wiki, 'pages');
const hubsDir = path.join(wiki, 'hubs');

const read = (f) => fs.readFileSync(f, 'utf8');
const listMd = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.md')) : []);
const baseName = (f) => f.replace(/\.md$/, '');

function frontmatter(txt) {
  const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = {};
  if (!m) return fm;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (kv) fm[kv[1].trim()] = kv[2].trim();
  }
  return fm;
}
// pull [[Target]] refs, stripping |alias and #heading.
// Ignores links inside fenced ``` blocks and inline `code` spans — pages that
// document the wiki mechanics write [[wikilinks]] as literal examples.
function wikilinks(txt) {
  const stripped = txt.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const out = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let m;
  while ((m = re.exec(stripped))) out.push(m[1].split('|')[0].split('#')[0].trim());
  return out;
}
function hubName(fm) {
  const m = (fm.hub || '').match(/\[\[([^\]]+)\]\]/);
  return m ? m[1].trim() : null;
}
function daysSince(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return null;
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

const pageFiles = listMd(pagesDir);
const hubFiles = listMd(hubsDir);

// set of every resolvable link target (page basenames + hub basenames + index)
const existing = new Set([...pageFiles, ...hubFiles].map(baseName));
if (fs.existsSync(path.join(wiki, 'index.md'))) existing.add('index');

const issues = { orphan: [], broken: [], stale: [], bloat: [] };

// cache hub file contents
const hubText = {};
for (const h of hubFiles) hubText[baseName(h)] = read(path.join(hubsDir, h));

// per-hub subnode counts
const hubCounts = {};

for (const f of pageFiles) {
  const name = baseName(f);
  const txt = read(path.join(pagesDir, f));
  const fm = frontmatter(txt);
  const hub = hubName(fm);

  // 1a. no hub field
  if (!hub) {
    issues.orphan.push(`${f} — no hub: field in frontmatter`);
  } else {
    hubCounts[hub] = (hubCounts[hub] || 0) + 1;
    // 1b. hub exists but doesn't link back to this subnode
    const ht = hubText[hub];
    if (ht === undefined) {
      issues.broken.push(`${f} — hub: [[${hub}]] but hubs/${hub}.md does not exist`);
    } else if (!ht.includes(`[[${name}]]`)) {
      issues.orphan.push(`${f} — not linked from its hub bullet list (hubs/${hub}.md)`);
    }
  }

  // 3. stale
  if ((fm.status || '') === 'active' && fm.updated) {
    const d = daysSince(fm.updated);
    if (d !== null && d > STALE_DAYS) issues.stale.push(`${f} — status:active, updated ${fm.updated} (${d}d ago)`);
  }
}

// 2. broken links across ALL wiki files (pages + hubs + index)
const scan = [];
for (const f of pageFiles) scan.push([`pages/${f}`, path.join(pagesDir, f)]);
for (const f of hubFiles) scan.push([`hubs/${f}`, path.join(hubsDir, f)]);
const indexFile = path.join(wiki, 'index.md');
if (fs.existsSync(indexFile)) scan.push(['index.md', indexFile]);

for (const [label, fp] of scan) {
  const txt = read(fp);
  for (const link of wikilinks(txt)) {
    if (!existing.has(link)) issues.broken.push(`${label} — broken [[${link}]] (no matching file)`);
  }
}

// 4. hub bloat
for (const [hub, n] of Object.entries(hubCounts)) {
  if (n > MAX_SUBNODES) issues.bloat.push(`${hub} — ${n} subnodes (> ${MAX_SUBNODES}, consider splitting)`);
}

// ---- report ----
const section = (title, arr, level) => {
  const icon = arr.length === 0 ? 'PASS' : level;
  console.log(`\n[${icon}] ${title} (${arr.length})`);
  for (const line of arr) console.log('   - ' + line);
};

console.log('brainz wiki lint  —  ' + new Date().toISOString().slice(0, 10));
console.log(`pages: ${pageFiles.length}   hubs: ${hubFiles.length}`);
section('Orphaned subnodes', issues.orphan, 'FAIL');
section('Broken wikilinks', issues.broken, 'FAIL');
section(`Stale active pages (> ${STALE_DAYS}d)`, issues.stale, 'WARN');
section(`Hub bloat (> ${MAX_SUBNODES} subnodes)`, issues.bloat, 'WARN');

const errors = issues.orphan.length + issues.broken.length;
const warns = issues.stale.length + issues.bloat.length;
console.log(`\n${errors === 0 && warns === 0 ? 'CLEAN — ready to demo.' : `${errors} error(s), ${warns} warning(s).`}`);
process.exit(errors > 0 ? 1 : 0);
