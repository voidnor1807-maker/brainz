'use strict';

/* BRAINZ front end — wires the nebula to a minimal HUD:
   commands, ask terminal + minimizable console, reader overlay, hero.
   One hue cycles slowly and drives the whole app (CSS + nebula). */

const $ = (s) => document.querySelector(s);

let neb = null;
let GRAPH = null;
let selectedNode = null;
let busy = false;
let heroFocus = null;
let askSession = null;   // Claude Code session id — threads the chat so follow-ups have context
let chatOpen = false;    // is the console currently showing an ask conversation

// ── shared cycling hue ────────────────────────────────────────
let HUE = 330;                       // start on magenta
const HUE_SPEED = 360 / 120000;      // full wheel per 120s (~30s between colors)
const HUE_LOCK = (() => { const v = new URLSearchParams(location.search).get('hue'); return v == null ? null : parseFloat(v); })();
let hueT0 = performance.now();
function tickHue() {
  if (HUE_LOCK != null) HUE = HUE_LOCK;
  else HUE = (330 + (performance.now() - hueT0) * HUE_SPEED) % 360;
  document.documentElement.style.setProperty('--h', HUE.toFixed(1));
  requestAnimationFrame(tickHue);
}

init();

async function init() {
  document.documentElement.style.setProperty('--h', HUE.toFixed(1));
  tickHue();
  GRAPH = await (await fetch('/api/graph')).json();
  buildNebula();
  graphSig = GRAPH.nodes.length + ':' + GRAPH.edges.length;
  setInterval(pollGraph, 2000);        // live: repaint whenever the wiki changes
  await loadRawFiles();
  wire();
  updateHero(null);
  $('#task-due').value = todayStr();
  loadTasks();
  setInterval(loadTasks, 60000);   // keep relative labels honest as time passes
  const want = new URLSearchParams(location.search).get('node');
  if (want) selectNode(want);
}

// ── tasks / agenda ────────────────────────────────────────────
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function relDue(due) {
  const t = new Date(due + 'T00:00:00'), n = new Date();
  const days = Math.round((t - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
  if (days < 0) return { grp: 'overdue', label: (-days === 1 ? '1d ago' : (-days) + 'd ago') };
  if (days === 0) return { grp: 'today', label: 'today' };
  if (days === 1) return { grp: 'upcoming', label: 'tomorrow' };
  if (days < 7) return { grp: 'upcoming', label: 'in ' + days + 'd' };
  return { grp: 'upcoming', label: due.slice(5).replace('-', '/') };
}
async function loadTasks() {
  try { const { tasks } = await (await fetch('/api/tasks')).json(); renderTasks(tasks.filter((t) => !t.done)); } catch {}
}
function renderTasks(open) {
  const list = $('#task-list');
  if (!open.length) { list.innerHTML = '<div class="task-empty">no open tasks</div>'; return; }
  open.sort((a, b) => a.due.localeCompare(b.due));
  const g = { overdue: [], today: [], upcoming: [] };
  for (const t of open) { const r = relDue(t.due); t._label = r.label; g[r.grp].push(t); }
  const sec = (name, arr, cls, over) => arr.length ? `<div class="task-grp ${cls}">${name}</div>` + arr.map((t) => taskRow(t, over)).join('') : '';
  list.innerHTML = sec('Overdue', g.overdue, 'g-over', true) + sec('Today', g.today, 'g-today', false) + sec('Upcoming', g.upcoming, 'g-up', false);
  list.querySelectorAll('.task .tick').forEach((el) => el.addEventListener('click', () => completeTask(el.closest('.task').dataset.id)));
  list.querySelectorAll('.task .del').forEach((el) => el.addEventListener('click', () => deleteTask(el.closest('.task').dataset.id)));
  wireWikilinks(list);
}
function taskRow(t, over) {
  return `<div class="task${over ? ' over' : ''}" data-id="${t.id}"><button class="tick" title="complete" aria-label="complete"></button><span class="t-title">${taskTitleHtml(t.title)}</span><span class="t-due">${escapeHtml(t._label)}</span><button class="del" title="delete" aria-label="delete">×</button></div>`;
}
function taskTitleHtml(title) {
  return escapeHtml(title).replace(/\[\[([^\]]+)\]\]/g, (_, i) => { const t = i.split('|')[0].split('#')[0].trim(); return `<a class="wl" data-node="${escapeHtml(t)}">${escapeHtml(i.includes('|') ? i.split('|')[1] : t)}</a>`; });
}
async function addTask(e) {
  e.preventDefault();
  const title = $('#task-title').value.trim(), due = $('#task-due').value;
  if (!title) return $('#task-title').focus();
  if (!due) return $('#task-due').focus();
  const r = await fetch('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, due }) });
  if (r.ok) { $('#task-title').value = ''; loadTasks(); }
}
async function completeTask(id) { await fetch('/api/tasks/' + id + '/done', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ done: true }) }); loadTasks(); }
async function deleteTask(id) { await fetch('/api/tasks/' + id, { method: 'DELETE' }); loadTasks(); }

// ── nebula ────────────────────────────────────────────────────
function buildNebula() {
  const params = new URLSearchParams(location.search);
  neb = new Nebula($('#nebula'), {
    getHue: () => HUE,
    stillFrames: params.has('still') ? (parseInt(params.get('still'), 10) || 60) : 0,
    onSelect: (id) => { if (id) selectNode(id); else deselect(); },
    onHover: () => {},
    onHeroChange: (node) => { if ((node && node.id) !== (heroFocus && heroFocus.id)) { heroFocus = node; updateHero(node); } },
  });
  neb.setData(GRAPH.nodes, GRAPH.edges);
  neb.start();
}

// ── hero readout ──────────────────────────────────────────────
function updateHero(node) {
  const num = $('#hero-num'), label = $('#hero-label');
  if (!node) { num.textContent = GRAPH.stats.nodes; label.textContent = 'nodes'; return; }
  num.textContent = node.degree;
  label.textContent = shortName(node.label) + ' · ' + node.degree + ' links';
}
function shortName(s) { return String(s).length > 24 ? s.slice(0, 23) + '…' : s; }

// ── selection → reader ────────────────────────────────────────
async function selectNode(id) {
  selectedNode = id;
  if (neb) neb.select(id);
  setCtx(id);
  await loadPage(id);
}
function deselect() { selectedNode = null; if (neb) neb.select(null); setCtx(null); $('#reader').dataset.open = 'false'; }

function setCtx(id) {
  const c = $('#ctx');
  if (!id) { c.hidden = true; return; }
  c.hidden = false; $('#ctx-name').textContent = id;
}

async function loadPage(name) {
  const r = $('#reader'); r.dataset.open = 'true'; r.setAttribute('aria-hidden', 'false');
  $('#reader-title').textContent = name; $('#reader-kind').textContent = '…';
  $('#reader-body').innerHTML = '<p class="tag">loading…</p>'; $('#reader-meta').innerHTML = '';
  const p = await (await fetch('/api/page?name=' + encodeURIComponent(name))).json();
  if (!p.exists) { $('#reader-body').innerHTML = '<p>No page for this node yet.</p>'; $('#reader-kind').textContent = 'phantom'; return; }
  $('#reader-kind').textContent = p.type === 'hub' ? 'hub' : (p.hub ? String(p.hub).replace(/^\[\[|\]\]$/g, '') : 'subnode');
  $('#reader-body').innerHTML = p.html;
  const meta = [];
  if (p.status) meta.push(p.status);
  if (p.updated) meta.push('updated ' + p.updated);
  (p.tags || []).slice(0, 6).forEach((t) => meta.push(t));
  $('#reader-meta').innerHTML = meta.map((m) => `<span class="tag">${escapeHtml(m)}</span>`).join('');
  wireWikilinks($('#reader-body'));
}
function wireWikilinks(scope) {
  scope.querySelectorAll('.wl[data-node]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); const t = a.dataset.node; if (neb && neb.byId[t] != null) selectNode(t);
  }));
}

// ── controls ──────────────────────────────────────────────────
function wire() {
  $('#ask-form').addEventListener('submit', (e) => { e.preventDefault(); doAsk(); });
  $('#ctx-clear').addEventListener('click', deselect);
  $('#reader-close').addEventListener('click', () => { $('#reader').dataset.open = 'false'; });
  document.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', () => doAction(b.dataset.action)));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#reader').dataset.open = 'false'; });

  // collapsible commands
  const cmdPanel = $('#cmd-panel'), cmdToggle = $('#cmd-toggle');
  cmdToggle.addEventListener('click', () => {
    const open = cmdPanel.classList.toggle('collapsed');
    cmdToggle.setAttribute('aria-expanded', String(!open));
  });

  // collapsible agenda + add-task form
  const agPanel = $('#agenda-panel'), agToggle = $('#agenda-toggle');
  agToggle.addEventListener('click', () => {
    const collapsed = agPanel.classList.toggle('collapsed');
    agToggle.setAttribute('aria-expanded', String(!collapsed));
  });
  $('#task-add').addEventListener('submit', addTask);

  // console minimize / close
  $('#con-min').addEventListener('click', () => {
    const c = $('#console'); const min = c.classList.toggle('min');
    $('#con-min').textContent = min ? '▸' : '▾';
  });
  $('#con-close').addEventListener('click', () => { $('#console').hidden = true; });
}

async function loadRawFiles() {
  const r = await (await fetch('/api/raw-files')).json();
  $('#ingest-file').innerHTML = (r.files || []).map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('') || '<option value="">no raw files</option>';
}

function doAsk() {
  if (busy) return;
  const q = $('#ask-box').value.trim();
  if (!q) { $('#ask-box').focus(); return; }
  const con = askConsole(q);                 // appends to the running chat thread
  $('#ask-box').value = '';
  stream('/api/ask', { question: q, node: selectedNode, session: askSession }, con);
}
async function doAction(name) {
  if (busy) return;
  let body = {}, label = '';
  if (name === 'lint') label = 'linting the wiki';
  else if (name === 'ingest') { const f = $('#ingest-file').value; if (!f) return flash('no raw file to ingest'); body.arg = f; label = 'ingesting raw/' + f; }
  else if (name === 'session') { const t = prompt('Summarize what happened, for the session log:'); if (!t || !t.trim()) return; body.arg = t.trim(); label = 'writing a session log'; }
  const con = startConsole(label);
  const before = (GRAPH && GRAPH.nodes) ? GRAPH.nodes.length : 0;
  await stream('/api/action/' + name, body, con);
  // ingest / session change the wiki — pull the rebuilt graph and repaint the nebula live
  if (name === 'ingest' || name === 'session') await refreshGraph(before, con);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function refreshGraph(before, con) {
  let g = null;
  for (let i = 0; i < 12; i++) {          // wait up to ~5s for the file-watcher to rebuild
    await sleep(400);
    try { g = await (await fetch('/api/graph')).json(); } catch { continue; }
    if (g.nodes.length !== before) break;  // the new node has landed
  }
  if (!g || !neb) return;
  GRAPH = g;
  neb.update(GRAPH.nodes, GRAPH.edges);
  heroFocus = null; updateHero(null);
  graphSig = g.nodes.length + ':' + g.edges.length;
  if (con) logLine(con, 'status', `<span class="arrow">✦</span><span>graph updated — ${g.nodes.length} nodes</span>`);
}

let graphSig = null;
async function pollGraph() {
  if (busy) return;                     // an in-flight action refreshes itself
  try {
    const g = await (await fetch('/api/graph')).json();
    const sig = g.nodes.length + ':' + g.edges.length;
    if (graphSig !== null && sig !== graphSig && neb) { GRAPH = g; neb.update(g.nodes, g.edges); heroFocus = null; updateHero(null); }
    graphSig = sig;
  } catch (e) {}
}

// console -------------------------------------------------------
function openConsole() { const c = $('#console'); c.hidden = false; c.classList.remove('min'); $('#con-min').textContent = '▾'; }
function startConsole(title) {
  openConsole();
  chatOpen = false;                    // an action interrupts the chat thread
  const body = $('#con-body'); body.innerHTML = '';
  const head = document.createElement('div'); head.className = 'log-line status';
  head.innerHTML = `<span class="arrow">❯</span><span>${escapeHtml(title)}</span>`;
  body.appendChild(head);
  const answer = document.createElement('div'); answer.className = 'answer cursor'; body.appendChild(answer);
  return { con: body, answer, buffer: '' };
}
// like startConsole, but appends to the ongoing chat instead of wiping it
function askConsole(q) {
  openConsole();
  const body = $('#con-body');
  if (!chatOpen) { body.innerHTML = ''; chatOpen = true; }
  const head = document.createElement('div'); head.className = 'log-line status ask-q';
  head.innerHTML = `<span class="arrow">❯</span><span>${escapeHtml(q)}</span>`;
  body.appendChild(head);
  const answer = document.createElement('div'); answer.className = 'answer cursor'; body.appendChild(answer);
  body.scrollTop = body.scrollHeight;
  return { con: body, answer, buffer: '', captureSession: true };
}
function flash(msg) { openConsole(); $('#con-body').innerHTML = `<div class="log-line error"><span class="arrow">✗</span><span>${escapeHtml(msg)}</span></div>`; }
function logLine(con, cls, html) { const d = document.createElement('div'); d.className = 'log-line ' + cls; d.innerHTML = html; con.con.insertBefore(d, con.answer); con.con.scrollTop = con.con.scrollHeight; }
function setLive(state, text) {
  const st = $('#con-state'); if (st) { st.textContent = '· ' + text; st.className = state; }
  $('#dock').dataset.state = state;
}

async function stream(url, body, con) {
  busy = true; setLive('working', 'working'); setBtns(true);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error || 'HTTP ' + res.status); }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl; while ((nl = buf.indexOf('\n')) !== -1) { const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (line) { let ev; try { ev = JSON.parse(line); } catch { continue; } onEvent(ev, con); } }
    }
  } catch (e) { logLine(con, 'error', `<span class="arrow">✗</span><span>${escapeHtml(e.message)}</span>`); setLive('error', 'error'); }
  finally { con.answer.classList.remove('cursor'); busy = false; setBtns(false); }
}
function onEvent(ev, con) {
  if (ev.t === 'status') logLine(con, 'status', `<span class="arrow">·</span><span>${escapeHtml(ev.text)}</span>`);
  else if (ev.t === 'tool') logLine(con, '', `<span class="arrow">▸</span><span class="tool">${escapeHtml(ev.tool)}</span>${ev.target ? ' <span>' + escapeHtml(ev.target) + '</span>' : ''}`);
  else if (ev.t === 'text') { con.buffer += ev.text + '\n'; con.answer.innerHTML = mdLite(con.buffer); con.con.scrollTop = con.con.scrollHeight; wireWikilinks(con.answer); }
  else if (ev.t === 'result') {
    if (con.captureSession && ev.session) askSession = ev.session;   // thread the chat for follow-ups
    if (ev.text && ev.text.trim()) { con.answer.innerHTML = mdLite(ev.text); wireWikilinks(con.answer); }
    const bits = []; if (ev.durationMs) bits.push((ev.durationMs / 1000).toFixed(1) + 's'); if (ev.cost) bits.push('$' + ev.cost.toFixed(4));
    if (bits.length) { const f = document.createElement('div'); f.className = 'answer-foot'; f.textContent = bits.join(' · '); con.con.appendChild(f); }
    setLive(ev.isError ? 'error' : 'done', ev.isError ? 'error' : 'done');
  } else if (ev.t === 'error') { logLine(con, 'error', `<span class="arrow">✗</span><span>${escapeHtml(ev.text)}</span>`); setLive('error', 'error'); }
  else if (ev.t === 'done') { con.con.scrollTop = con.con.scrollHeight; setTimeout(() => { if (!busy) setLive('idle', 'idle'); }, 2600); }
}
function setBtns(d) { $('#ask-send').disabled = d; document.querySelectorAll('[data-action]').forEach((b) => b.disabled = d); }

// ── tiny markdown for answers ─────────────────────────────────
function mdLite(md) {
  let h = escapeHtml(md);
  h = h.replace(/```([\s\S]*?)```/g, (_, c) => `<pre><code>${c}</code></pre>`);
  h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
  h = h.replace(/\[\[([^\]]+)\]\]/g, (_, i) => { const t = i.split('|')[0].split('#')[0].trim(); return `<a class="wl" data-node="${escapeHtml(t)}">${escapeHtml(i.includes('|') ? i.split('|')[1] : t)}</a>`; });
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  h = h.replace(/^\s*[-*]\s+(.+)$/gm, '<li>$1</li>');
  h = h.replace(/(<li>[\s\S]*?<\/li>)/g, (m) => '<ul>' + m + '</ul>').replace(/<\/ul>\s*<ul>/g, '');
  h = h.split(/\n{2,}/).map((p) => /^\s*<(ul|pre|li)/.test(p) ? p : (p.trim() ? '<p>' + p.replace(/\n/g, '<br>') + '</p>' : '')).join('');
  return h;
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
