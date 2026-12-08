/* =========================================================
   AWL 570 — sieve passes
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const S = {
  words: [],
  wordMap: new Map(),
  state: null,
  stats: null,
  next: null,
  network: null,
  ready: false,
  route: '/',
  lastSync: 0,
  lastBootstrap: 0,
};

const STATUS = {
  unseen: { label: '未筛', cls: 'unseen' },
  pending: { label: '待筛', cls: 'pending' },
  unknown: { label: '生词', cls: 'unknown' },
  known: { label: '认识', cls: 'known' },
};

const ICONS = {
  arrowLeft: '<path d="M15 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowRight: '<path d="M9 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="M6 6l12 12M18 6 6 18" stroke-linecap="round"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7" stroke-linecap="round" stroke-linejoin="round"/>',
  star: '<path d="m12 3.4 2.6 5.3 5.9.9-4.3 4.2 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.2 5.9-.9L12 3.4Z" stroke-linejoin="round"/>',
  speaker: '<path d="M4 9.5v5h3.4L13 19V5L7.4 9.5H4Z" stroke-linejoin="round"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a7.8 7.8 0 0 1 0 11" stroke-linecap="round"/>',
  search: '<circle cx="11" cy="11" r="6.4"/><path d="m16 16 4.2 4.2" stroke-linecap="round"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3" stroke-linejoin="round"/>',
  download: '<path d="M12 3v12m0 0 4.4-4.4M12 15l-4.4-4.4M4 20h16" stroke-linecap="round" stroke-linejoin="round"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 13h9.4l.8-13M10 11v5M14 11v5" stroke-linecap="round" stroke-linejoin="round"/>',
  rotate: '<path d="M20 7v5h-5M4 17v-5h5" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.1 8.2A7.4 7.4 0 0 1 19 10.5M18 15.8A7.4 7.4 0 0 1 5 13.5" stroke-linecap="round"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17" stroke-linecap="round"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2" stroke-linecap="round"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z" stroke-linejoin="round"/><path d="m3 12.5 9 5 9-5M3 16.5l9 5 9-5" stroke-linejoin="round"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.5V12l3.2 2" stroke-linecap="round" stroke-linejoin="round"/>',
  sparkles: '<path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3ZM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" stroke-linejoin="round"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.7v.01" stroke-linecap="round"/>',
  wifi: '<path d="M3.5 9.4a13 13 0 0 1 17 0M6.4 12.6a8.7 8.7 0 0 1 11.2 0M9.2 15.7a4.4 4.4 0 0 1 5.6 0" stroke-linecap="round"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/>',
  external: '<path d="M14 4h6v6M20 4l-8.5 8.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronDown: '<path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/>',
  flame: '<path d="M12.6 2.6c.4 3.2-1.7 4.4-3.1 6.3-1.2 1.6-2 3-2 5.1a4.9 4.9 0 0 0 9.8 0c0-1.6-.6-2.8-1.4-3.9-.2 1.2-.9 2-1.8 2.3.5-2.4-.2-5.1-1.5-6.9-.5 1.5-1.4 2.4-2.4 3.3.8-2.5 1.6-4.2 2.4-6.2Z" fill="currentColor" stroke="none"/>',
  book: '<path d="M4 5.2A2.2 2.2 0 0 1 6.2 3H11v17H6.2A2.2 2.2 0 0 0 4 22V5.2ZM20 5.2A2.2 2.2 0 0 0 17.8 3H13v17h4.8A2.2 2.2 0 0 1 20 22V5.2Z" stroke-linejoin="round"/>',
  home: '<path d="m3.5 10.7 8.5-7 8.5 7V20a.9.9 0 0 1-.9.9h-5V14h-4.2v6.9h-5a.9.9 0 0 1-.9-.9v-9.3Z" stroke-linejoin="round"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke-linecap="round"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.96 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3v-4h.08A1.7 1.7 0 0 0 4.6 8.96a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 8.96 4.6 1.7 1.7 0 0 0 10 3.08V3h4v.08a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 8.96 1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z" stroke-linecap="round" stroke-linejoin="round"/>',
};

function icon(name, cls = '') {
  return `<svg${cls ? ` class="${cls}"` : ''} width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* ---------------- utilities ---------------- */

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function formatDateCN(date = new Date()) {
  const week = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
  return `${date.getMonth() + 1}月${date.getDate()}日 · 周${week}`;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return '夜深了';
  if (h < 11) return '早上好';
  if (h < 13) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

function relativeTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 48 * 60 * 60 * 1000) return '昨天';
  return `${Math.floor(diff / 86400000)} 天前`;
}

function formatDuration(ms) {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  if (total < 60) return `${total} 秒`;
  const min = Math.floor(total / 60);
  if (min < 60) return `${min} 分 ${total % 60} 秒`;
  return `${Math.floor(min / 60)} 小时 ${min % 60} 分`;
}

function sublistName(n) {
  return `Sublist ${n}`;
}

function lengthClass(word) {
  const n = String(word || '').length;
  if (n > 14) return ' xlong';
  if (n > 11) return ' long';
  return '';
}

function allForms(word) {
  return [...new Set((word.forms || []).flatMap((f) => String(f).split('或')).filter(Boolean))]
    .filter((f) => /[a-zA-Z]/.test(f))
    .slice(0, 8);
}

function highlightExample(word) {
  const target = esc(word.example || '');
  if (!target) return '';
  const forms = [word.word, ...allForms(word)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!forms.length) return target;
  try {
    const re = new RegExp(`(${forms.join('|')})`, 'gi');
    return target.replace(re, '<mark>$1</mark>');
  } catch {
    return target;
  }
}

function ringHtml(percent, className = 'ring', strokeWidth = 7) {
  const p = clamp(Number(percent) || 0, 0, 100);
  const r = 52;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - p / 100);
  return `<svg class="${className}" viewBox="0 0 120 120" aria-hidden="true">
    <circle class="ring-track" cx="60" cy="60" r="${r}" style="stroke-width:${strokeWidth}"></circle>
    <circle class="ring-fill" cx="60" cy="60" r="${r}" style="stroke-width:${strokeWidth};stroke-dasharray:${c.toFixed(2)};stroke-dashoffset:${offset.toFixed(2)}"></circle>
  </svg>`;
}

function toast(message, type = 'info') {
  const region = $('#toast-region');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${icon(type === 'error' ? 'info' : 'check')}<span>${esc(message)}</span>`;
  region.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('无法连接服务器，请检查 Wi-Fi 或 Tailscale');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error('服务器返回了无法解析的数据');
  }
  if (!res.ok) {
    const err = new Error(data?.error || `请求失败（${res.status}）`);
    err.status = res.status;
    err.expectedWordId = data?.expectedWordId;
    throw err;
  }
  return data;
}

/* ---------------- state helpers ---------------- */

function sieve() {
  return S.state?.sieve || { status: 'active', round: 1, queue: [], decisions: {}, index: 0 };
}

function decisionFor(id) {
  return sieve().decisions?.[String(id)] || null;
}

function metaFor(id) {
  return S.state?.words?.[String(id)] || {
    knownCount: 0,
    unknownCount: 0,
    lastDecision: null,
    lastRound: 0,
    lastAt: 0,
    favorite: false,
  };
}

function wordStatus(id) {
  const d = decisionFor(id);
  if (d) return d.known ? 'known' : 'unknown';
  const s = sieve();
  if (s.status === 'active' && s.queue?.includes(Number(id))) return 'pending';
  const meta = metaFor(id);
  if (meta.lastDecision === 'known') return 'known';
  if (meta.lastDecision === 'unknown') return 'unknown';
  return 'unseen';
}

function statusInfo(key) {
  return STATUS[key] || STATUS.unseen;
}

function applyBootstrap(data) {
  S.words = data.words;
  S.wordMap = new Map(data.words.map((w) => [w.id, w]));
  S.state = data.progress;
  S.stats = data.stats;
  S.next = data.next;
  S.network = data.network;
  S.ready = true;
  S.lastSync = Date.now();
  S.lastBootstrap = data.serverTime;
  updateChrome();
}

function applyNextResponse(r) {
  S.stats = r.stats;
  S.next = r.next;
  S.lastSync = Date.now();
  updateChrome();
}

function applyDecision(r, wordId) {
  const s = sieve();
  s.status = r.status;
  s.decisions[String(wordId)] = r.decision;
  S.state.words[String(wordId)] = r.wordMeta;
  S.state.history = r.stats.history;
  S.state.totals = r.stats.totals;
  S.state.recent.unshift({
    wordId,
    known: r.decision.known,
    at: r.decision.at,
    round: s.round,
    revealed: r.decision.revealed,
  });
  S.state.recent = S.state.recent.slice(0, 100);
  S.stats = r.stats;
  S.next = r.next;
  S.lastSync = Date.now();
  updateChrome();
}

function applyRound(r) {
  if (r.progress) S.state = r.progress;
  S.stats = r.stats;
  S.next = r.next;
  S.lastSync = Date.now();
  updateChrome();
}

async function syncBootstrap() {
  const data = await api('/api/bootstrap');
  applyBootstrap(data);
  return data;
}

function updateChrome() {
  const round = S.stats?.round || 1;
  const unknown = S.stats?.unknownCount || 0;
  const roundEl = $('#round-value');
  const unknownEl = $('#round-unknown-value');
  if (roundEl) roundEl.textContent = round;
  if (unknownEl) unknownEl.textContent = `${unknown} 生词`;
  const chip = $('#round-chip');
  if (chip) chip.title = `第 ${round} 轮 · ${unknown} 个生词`;
}

function setActiveNav(path) {
  const navKey = path === '/' ? 'home' : path.replace(/^\//, '');
  $$('[data-nav]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.nav === navKey);
  });
}

function currentPath() {
  const p = window.location.pathname.replace(/\/+$/, '');
  return p || '/';
}

function navigate(path, { replace = false } = {}) {
  if (replace) window.history.replaceState({}, '', path);
  else window.history.pushState({}, '', path);
  renderRoute();
}

/* ---------------- theme ---------------- */

const THEME_KEY = 'awl-theme';
const themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function themeMode() {
  const v = localStorage.getItem(THEME_KEY);
  return ['light', 'dark', 'auto'].includes(v) ? v : 'auto';
}

function applyTheme(mode = themeMode()) {
  const actual = mode === 'auto' ? (themeMedia?.matches ? 'dark' : 'light') : mode;
  document.documentElement.dataset.theme = actual;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', actual === 'dark' ? '#0f1511' : '#173b2e');
  $$('.theme-seg button').forEach((b) => b.classList.toggle('is-active', b.dataset.themeMode === mode));
}

function setTheme(mode) {
  localStorage.setItem(THEME_KEY, mode);
  applyTheme(mode);
}

function toggleTheme() {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}

if (themeMedia) {
  themeMedia.addEventListener?.('change', () => {
    if (themeMode() === 'auto') applyTheme('auto');
  });
}

/* ---------------- rendering helpers ---------------- */

function setView(html) {
  $('#view').innerHTML = html;
}

function renderLoading(message = '正在读取筛选进度…') {
  setView(`<div class="loading-screen"><div><div class="loader"></div><p>${esc(message)}</p></div></div>`);
}

function renderError(err) {
  setView(`<div class="card error-card page">
    <div class="eyebrow">连接中断</div>
    <h1>暂时没有拿到数据</h1>
    <p>${esc(err?.message || '请确认这台 Mac 上的服务仍在运行。')}</p>
    <button class="btn btn-primary" type="button" data-action="retry">重新连接</button>
  </div>`);
}

function statCard({ label, value, unit, note, iconName, tone = '' }) {
  return `<div class="stat-card ${tone}">
    <div class="stat-label">${esc(label)}</div>
    <div class="stat-value">${value}${unit ? `<small> ${esc(unit)}</small>` : ''}</div>
    <div class="stat-note">${esc(note)}</div>
    <span class="stat-icon">${icon(iconName)}</span>
  </div>`;
}

function statusPill(key) {
  const s = statusInfo(key);
  return `<span class="pill status-pill ${s.cls}"><span class="status-dot ${s.cls}"></span>${s.label}</span>`;
}

function decisionChip(known) {
  return known
    ? `<span class="rating-chip good">认识</span>`
    : `<span class="rating-chip again">生词</span>`;
}

function recentItem(entry) {
  const w = S.wordMap.get(entry.wordId);
  if (!w) return '';
  return `<div class="recent-item">
    <span class="status-dot ${entry.known ? 'known' : 'unknown'}"></span>
    <div class="recent-word">
      <strong>${esc(w.word)}</strong>
      <small>第 ${entry.round} 轮 · ${relativeTime(entry.at)}</small>
    </div>
    ${decisionChip(entry.known)}
  </div>`;
}

function funnelRows() {
  const rounds = S.stats?.rounds || [];
  let prev = S.stats?.total || 570;
  return rounds.map((r) => {
    const from = r.total || prev;
    const row = {
      round: r.round,
      from,
      to: r.unknown,
      total: r.total,
      known: r.known,
      done: r.done ?? r.total,
      status: r.status,
      durationMs: r.durationMs,
    };
    prev = r.unknown;
    return row;
  });
}

function funnelHtml() {
  const rows = funnelRows();
  const start = S.stats?.total || 570;
  return `<div class="funnel-list">
    <div class="funnel-row funnel-start">
      <span class="funnel-round">起始</span>
      <div class="funnel-track"><span class="funnel-fill" style="width:100%"></span></div>
      <span class="funnel-count"><strong>${start}</strong> 词</span>
      <span class="pill">全部</span>
    </div>
    ${rows.map((r) => `<div class="funnel-row ${r.status === 'active' ? 'is-active' : ''}">
      <span class="funnel-round">第 ${r.round} 轮</span>
      <div class="funnel-track"><span class="funnel-fill" style="width:${Math.max(2, pct(r.from, start))}%"></span></div>
      <span class="funnel-count">${r.from} → <strong>${r.to}</strong>${r.status === 'active' ? `<small> 已标记</small>` : ''}</span>
      <span class="pill ${r.status === 'active' ? 'pill-accent' : ''}">${r.status === 'active' ? `${r.done}/${r.total}` : '完成'}</span>
    </div>`).join('')}
  </div>`;
}

function roundStatusLabel(entry) {
  if (entry.status === 'active') return '进行中';
  if (entry.unknown === 0) return '清空';
  return '完成';
}

/* ---------------- home ---------------- */

function renderHome() {
  if (!S.ready) return renderLoading();
  const st = S.stats;
  const s = sieve();
  const nextWord = S.next?.wordId ? S.wordMap.get(S.next.wordId) : (st.nextWordId ? S.wordMap.get(st.nextWordId) : null);
  const active = st.status === 'active';
  const complete = st.status === 'round-complete';
  const finished = st.status === 'finished';
  const unknownWords = (st.unknownIds || []).map((id) => S.wordMap.get(id)).filter(Boolean);
  const heroPct = active ? st.roundPercent : complete ? pct(st.roundKnown, st.roundTotal) : 100;

  let hero;
  if (active) {
    hero = `<section class="hero-card">
      <div class="hero-copy">
        <span class="hero-kicker"><span class="dot"></span>第 ${st.round} 轮 · 快速筛</span>
        ${nextWord ? `<h1 class="hero-word${lengthClass(nextWord.word)}">${esc(nextWord.word)}</h1>
          <div class="hero-ipa">${esc(nextWord.ipa || '')}</div>
          <p class="hero-zh">已过 ${st.roundDone} / ${st.roundTotal} 个词 · 已标记 ${st.roundUnknown} 个生词</p>` : `<h1 class="hero-word">Ready.</h1><p class="hero-zh">当前轮已经结束，去处理这一轮的生词吧。</p>`}
        <div class="hero-actions">
          <a class="btn btn-primary" href="/sieve" data-link>继续筛选 ${icon('arrowRight')}</a>
          <a class="btn btn-ghost" href="/review" data-link>看生词${st.unknownCount ? ` · ${st.unknownCount}` : ''}</a>
        </div>
      </div>
      <div class="hero-side">
        <div class="ring-wrap">${ringHtml(heroPct)}<div class="ring-center"><strong>${heroPct}%</strong><span>本轮进度</span></div></div>
        <p class="hero-side-note">还剩 <strong>${st.roundRemaining}</strong> 个词待筛</p>
      </div>
    </section>`;
  } else if (complete) {
    hero = `<section class="hero-card">
      <div class="hero-copy">
        <span class="hero-kicker"><span class="dot"></span>第 ${st.round} 轮 · 完成</span>
        <h1 class="hero-word">${st.unknownCount}<span class="hero-unit"> 个生词</span></h1>
        <p class="hero-zh">从 ${st.roundTotal} 个词中筛出 ${st.unknownCount} 个。先针对性看一遍，再进入第 ${st.round + 1} 轮。</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="/review" data-link>复习这 ${st.unknownCount} 个 ${icon('arrowRight')}</a>
          <button class="btn btn-ghost" type="button" data-action="next-round">直接进入第 ${st.round + 1} 轮</button>
        </div>
      </div>
      <div class="hero-side">
        <div class="ring-wrap">${ringHtml(heroPct)}<div class="ring-center"><strong>${st.roundKnown}</strong><span>本轮筛掉</span></div></div>
        <p class="hero-side-note">下一轮只会出现 <strong>${st.unknownCount}</strong> 个生词</p>
      </div>
    </section>`;
  } else {
    hero = `<section class="hero-card">
      <div class="hero-copy">
        <span class="hero-kicker"><span class="dot"></span>第 ${st.cycle} 个周期 · 完成</span>
        <h1 class="hero-word">Clear.</h1>
        <p class="hero-zh">最后一轮 ${st.roundTotal} 个词全部认识，0 个生词。想再巩固一遍，随时重新开始。</p>
        <div class="hero-actions">
          <button class="btn btn-primary" type="button" data-action="restart-cycle">重新过一遍 570 ${icon('rotate')}</button>
          <a class="btn btn-ghost" href="/stats" data-link>查看轮次</a>
        </div>
      </div>
      <div class="hero-side">
        <div class="ring-wrap">${ringHtml(100)}<div class="ring-center"><strong>100%</strong><span>已筛完</span></div></div>
        <p class="hero-side-note">共完成 <strong>${st.round}</strong> 轮筛选</p>
      </div>
    </section>`;
  }

  const roundHistory = (st.cycleHistory || []).slice(-4).reverse();
  const recent = (S.state.recent || []).slice(0, 5).map(recentItem).join('');

  setView(`<div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">${formatDateCN()} · 周期 ${st.cycle}</div>
        <h1 class="page-title">${active ? '快速过，筛出不会的。' : complete ? '这一轮筛完了。' : '筛干净了。'}</h1>
        <p class="page-sub">不按计划，不设每日任务。认识就直接过，不认识就丢进下一轮，越筛越少。</p>
      </div>
    </div>

    ${hero}

    <div class="stat-grid">
      ${statCard({ label: '本轮已筛', value: st.roundDone, unit: `/ ${st.roundTotal}`, note: `还剩 ${st.roundRemaining} 个待筛`, iconName: 'layers', tone: 'accent' })}
      ${statCard({ label: '当前生词', value: st.unknownCount, unit: '个', note: finished ? '已经没有生词' : complete ? '下一轮的候选' : '已标记，还会增加', iconName: 'target', tone: 'terra' })}
      ${statCard({ label: '本轮认识', value: st.roundKnown, unit: '个', note: `占已筛 ${st.roundDone ? pct(st.roundKnown, st.roundDone) : 0}%`, iconName: 'check', tone: 'gold' })}
      ${statCard({ label: '累计决策', value: st.totals.decisions, unit: '次', note: `认识率 ${st.knownRate}%`, iconName: 'chart' })}
    </div>

    <div class="home-columns section">
      <div class="card daily-card">
        <div class="daily-top"><h2>筛选漏斗</h2><span>从 570 开始，每轮只留下生词</span></div>
        ${funnelHtml()}
        <div class="settings-actions" style="margin-top:16px">
          ${complete ? `<button class="btn btn-soft btn-sm" type="button" data-action="next-round">开始第 ${st.round + 1} 轮 ${icon('arrowRight')}</button>` : ''}
          ${finished ? `<button class="btn btn-soft btn-sm" type="button" data-action="restart-cycle">重新开始 ${icon('rotate')}</button>` : ''}
          ${active ? `<a class="btn btn-soft btn-sm" href="/sieve" data-link>回到筛选 ${icon('arrowRight')}</a>` : ''}
        </div>
      </div>

      <div class="card daily-card">
        <div class="daily-top">
          <h2>本轮生词</h2>
          <a href="/review" data-link>全部 ${st.unknownCount}</a>
        </div>
        ${unknownWords.length ? `<div class="unknown-mini-list">
          ${unknownWords.slice(0, 7).map((w) => `<button class="unknown-mini" type="button" data-action="open-word" data-id="${w.id}">
            <strong>${esc(w.word)}</strong><span>${esc(w.zh.split('；')[0])}</span>
          </button>`).join('')}
        </div>` : `<div class="empty-state" style="padding:30px 10px;border:0"><h3>还没有生词</h3><p>筛到不认识的词会自动集中到这里。</p></div>`}
        ${unknownWords.length > 7 ? `<p class="muted" style="font-size:11px;margin:10px 0 0">还有 ${unknownWords.length - 7} 个，去生词页看全部。</p>` : ''}
      </div>
    </div>

    <section class="section">
      <div class="section-head"><h2>轮次记录</h2><a href="/stats" data-link>完整统计</a></div>
      <div class="card round-list">
        ${roundHistory.length ? roundHistory.map((r) => `<div class="round-row">
          <span class="round-index">第 ${r.round} 轮</span>
          <span class="round-count">${r.total} 词</span>
          <span class="round-arrow">→</span>
          <span class="round-unknown">${r.unknown} 生词</span>
          <span class="round-duration">${formatDuration(r.durationMs)}</span>
          <span class="pill ${r.unknown === 0 ? 'pill-accent' : 'pill-terra'}">${roundStatusLabel(r)}</span>
        </div>`).join('') : `<div class="empty-state" style="padding:28px 10px;border:0"><p>完成第一轮后，这里会留下每一轮的筛选结果。</p></div>`}
      </div>
    </section>

    <p class="muted" style="margin:30px 2px 0;font-size:11px">进度保存在这台 Mac 上 · 换设备打开同一地址，会从同一个待筛词继续。</p>
  </div>`);
}

/* ---------------- sieve screening ---------------- */

const screen = {
  active: false,
  initToken: 0,
  busy: false,
  word: null,
  revealed: false,
  startedAt: 0,
  autoTimer: null,
};

async function initScreen() {
  const token = ++screen.initToken;
  screen.active = true;
  screen.busy = false;
  screen.word = null;
  screen.revealed = false;
  renderLoading('正在准备当前待筛词…');
  try {
    const r = await api('/api/next');
    if (token !== screen.initToken || currentPath() !== '/sieve') return;
    applyNextResponse(r);
    if (r.next?.wordId) {
      const w = S.wordMap.get(r.next.wordId);
      if (w) {
        screen.word = w;
        screen.revealed = Boolean(S.state.settings.revealByDefault);
        screen.startedAt = Date.now();
      }
    }
    renderScreen();
    maybeAutoSpeak();
  } catch (err) {
    if (token === screen.initToken && currentPath() === '/sieve') renderError(err);
  }
}

function maybeAutoSpeak() {
  if (!S.state?.settings?.autoSpeak || !screen.word) return;
  clearTimeout(screen.autoTimer);
  screen.autoTimer = setTimeout(() => speakWord(screen.word.word), 400);
}

function speakWord(text) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.86;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) => /^en-US/i.test(v.lang) && /Samantha|Ava|Allison|Serena|Google US/i.test(v.name))
      || voices.find((v) => /^en-US/i.test(v.lang))
      || voices.find((v) => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
  } catch {
    /* speech is a progressive enhancement */
  }
}

function renderScreen() {
  if (!screen.active) {
    initScreen();
    return;
  }
  if (S.stats.status !== 'active' || !S.next?.wordId) {
    renderRoundSummary();
    return;
  }
  const w = S.wordMap.get(S.next.wordId);
  if (!w) {
    initScreen();
    return;
  }
  if (screen.word?.id !== w.id) {
    screen.word = w;
    screen.revealed = Boolean(S.state.settings.revealByDefault);
    screen.startedAt = Date.now();
  }

  const st = S.stats;
  const meta = metaFor(w.id);
  const isRepeat = meta.lastDecision === 'unknown' || meta.unknownCount > 0;
  const fav = Boolean(meta.favorite);
  const details = screen.revealed
    ? `<div class="sieve-details">
        <p class="meaning">${esc(w.zh)}</p>
        ${w.definition ? `<p class="definition">${esc(w.definition)}</p>` : ''}
        <div class="example-card">
          <div class="example-label">${icon('sparkles')} Example</div>
          <p class="example-en">${highlightExample(w)}</p>
          ${w.exampleZh ? `<p class="example-zh">${esc(w.exampleZh)}</p>` : ''}
        </div>
      </div>`
    : `<button class="sieve-reveal" type="button" data-action="reveal">
        <span>${icon('chevronDown')} 先看一眼释义</span><small>Space</small>
      </button>`;

  setView(`<div class="study-page">
    <div class="study-top">
      <a class="icon-button" href="/" data-link aria-label="退出筛选" title="退出筛选">${icon('arrowLeft')}</a>
      <div class="study-progress">
        <div class="study-progress-label">
          <span>第 <strong>${st.round}</strong> 轮 · 快速筛</span>
          <span>${st.roundDone} / ${st.roundTotal}</span>
        </div>
        <div class="bar"><span style="width:${Math.max(2, st.roundPercent)}%"></span></div>
      </div>
      <button class="icon-button" type="button" data-action="speak" aria-label="朗读单词" title="朗读单词">${icon('speaker')}</button>
    </div>
    <div class="study-body">
      <div class="study-card sieve-card" id="sieve-card">
        <div class="study-card-top">
          <div class="study-meta">
            <span class="pill pill-accent">${sublistName(w.sublist)}</span>
            ${statusPill(isRepeat ? 'unknown' : 'pending')}
            ${isRepeat ? `<span class="pill pill-terra">复筛</span>` : ''}
          </div>
          <button class="study-fav ${fav ? 'is-on' : ''}" type="button" data-action="toggle-favorite" data-id="${w.id}" aria-label="${fav ? '取消收藏' : '收藏'}">${icon('star')}</button>
        </div>
        <div class="word-head">
          <div class="word-main">
            <h1 class="word-display${lengthClass(w.word)}">${esc(w.word)}</h1>
            <div class="word-pron">
              ${w.ipa ? `<span class="ipa">${esc(w.ipa)}</span>` : ''}
              <button class="audio-button" type="button" data-action="speak">${icon('speaker')} 朗读</button>
            </div>
            ${w.pos?.length ? `<div class="pos-tags">${w.pos.map((p) => `<span class="pos-tag">${esc(p)}</span>`).join('')}</div>` : ''}
          </div>
        </div>
        ${details}
        <div class="sieve-actions">
          <button class="sieve-btn known" type="button" data-action="decide" data-known="true">
            <strong>认识</strong><span><span class="key-hint">← / 1 · </span>下一轮不再出现</span>
          </button>
          <button class="sieve-btn unknown" type="button" data-action="decide" data-known="false">
            <strong>不认识</strong><span><span class="key-hint">→ / 2 · </span>放进下一轮</span>
          </button>
        </div>
        ${screen.revealed ? `<button class="sieve-collapse" type="button" data-action="reveal">收起释义</button>` : ''}
        ${S.stats.canUndo ? `<button class="sieve-undo" type="button" data-action="undo">${icon('rotate')} 撤销上一个判断 <span class="kbd">Backspace</span></button>` : ''}
      </div>
      <div class="study-footer">
        <div class="keys">
          <span class="key-group"><span class="kbd">←</span><span class="kbd">1</span> 认识</span>
          <span class="key-group"><span class="kbd">→</span><span class="kbd">2</span> 不认识</span>
          <span class="key-group"><span class="kbd">Space</span> 释义</span>
          <span class="key-group"><span class="kbd">A</span> 朗读</span>
        </div>
        <span>${st.roundUnknown ? `本轮已标记 ${st.roundUnknown} 个生词` : '先凭第一印象判断'}</span>
      </div>
    </div>
  </div>`);
}

function renderRoundSummary() {
  const st = S.stats;
  const complete = st.status === 'round-complete';
  const finished = st.status === 'finished';
  const unknownWords = (st.unknownIds || []).map((id) => S.wordMap.get(id)).filter(Boolean);
  const title = finished ? '筛完了。' : `第 ${st.round} 轮完成`;
  const sub = finished
    ? `最后一轮 ${st.roundTotal} 个词全部认识，0 个生词。`
    : `从 ${st.roundTotal} 个词中筛出 ${st.unknownCount} 个生词。先针对性看一遍，再进入第 ${st.round + 1} 轮。`;

  setView(`<div class="study-page">
    <div class="study-top">
      <a class="icon-button" href="/" data-link aria-label="返回首页">${icon('arrowLeft')}</a>
      <div class="study-progress">
        <div class="study-progress-label"><span>第 <strong>${st.round}</strong> 轮</span><span>${st.roundDone} / ${st.roundTotal}</span></div>
        <div class="bar"><span style="width:100%"></span></div>
      </div>
      <span style="width:40px"></span>
    </div>
    <div class="study-body">
      <div class="study-card complete-card">
        <div class="complete-orbit">${icon(finished ? 'check' : 'layers')}</div>
        <h1>${title}</h1>
        <p>${sub}</p>
        <div class="complete-stats">
          <div class="complete-stat"><strong>${st.roundTotal}</strong><span>本轮词数</span></div>
          <div class="complete-stat"><strong>${st.roundKnown}</strong><span>认识</span></div>
          <div class="complete-stat"><strong>${st.unknownCount}</strong><span>生词</span></div>
        </div>
        ${!finished && unknownWords.length ? `<div class="sieve-summary-list">
          ${unknownWords.slice(0, 8).map((w) => `<span class="mini-chip">${esc(w.word)} <small>${esc(w.zh.split('；')[0])}</small></span>`).join('')}
          ${unknownWords.length > 8 ? `<span class="mini-chip">+ ${unknownWords.length - 8}</span>` : ''}
        </div>` : ''}
        <div class="complete-actions">
          ${st.canUndo ? `<button class="btn btn-ghost" type="button" data-action="undo">${icon('rotate')} 撤销上一个判断</button>` : ''}
          ${complete ? `<a class="btn btn-primary" href="/review" data-link>复习这 ${st.unknownCount} 个 ${icon('arrowRight')}</a>` : ''}
          ${complete ? `<button class="btn btn-ghost" type="button" data-action="next-round">开始第 ${st.round + 1} 轮</button>` : ''}
          ${finished ? `<button class="btn btn-primary" type="button" data-action="restart-cycle">重新过一遍 570 ${icon('rotate')}</button>` : ''}
          <a class="btn btn-ghost" href="/" data-link>回到首页</a>
        </div>
      </div>
    </div>
  </div>`);
}

async function decideSieve(known) {
  if (!screen.word || screen.busy) return;
  const word = screen.word;
  screen.busy = true;
  $$('.sieve-btn').forEach((b) => { b.disabled = true; });
  try {
    const r = await api('/api/sieve/decide', {
      method: 'POST',
      body: { wordId: word.id, known, revealed: screen.revealed },
    });
    applyDecision(r, word.id);
    if (r.status !== 'active') {
      screen.word = null;
      screen.busy = false;
      renderRoundSummary();
      return;
    }
    const card = $('#sieve-card');
    if (card) {
      card.classList.add('is-leaving');
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    const nextWord = r.next?.wordId ? S.wordMap.get(r.next.wordId) : null;
    if (nextWord) {
      screen.word = nextWord;
      screen.revealed = Boolean(S.state.settings.revealByDefault);
      screen.startedAt = Date.now();
      screen.busy = false;
      renderScreen();
      maybeAutoSpeak();
    } else {
      screen.word = null;
      screen.busy = false;
      renderRoundSummary();
    }
  } catch (err) {
    if (err.status === 409) {
      toast('其他设备已经更新了进度，正在同步…');
      screen.active = false;
      initScreen();
    } else {
      toast(err.message, 'error');
    }
  } finally {
    screen.busy = false;
    $$('.sieve-btn').forEach((b) => { b.disabled = false; });
  }
}

/* ---------------- unknown review ---------------- */

function renderReview() {
  if (!S.ready) return renderLoading();
  const st = S.stats;
  const ids = st.unknownIds || [];
  const words = ids.map((id) => S.wordMap.get(id)).filter(Boolean);
  const roundComplete = st.status === 'round-complete';
  const finished = st.status === 'finished';
  const title = roundComplete ? `第 ${st.round} 轮的生词。` : finished ? '没有生词。' : '这一轮的生词。';
  const sub = roundComplete
    ? `从 ${st.roundTotal} 个词里筛出 ${words.length} 个。先看一遍，再进入第 ${st.round + 1} 轮。`
    : finished
      ? '这一轮所有词都认识，生词堆已经清空。'
      : `本轮已标记 ${words.length} 个生词。继续筛选后，这里还会增加。`;

  setView(`<div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">Unknown Pile · 第 ${st.round} 轮</div>
        <h1 class="page-title">${title}</h1>
        <p class="page-sub">${sub}</p>
      </div>
      <div class="settings-actions">
        ${roundComplete ? `<button class="btn btn-primary btn-sm" type="button" data-action="next-round">开始第 ${st.round + 1} 轮 ${icon('arrowRight')}</button>` : ''}
        ${!finished ? (roundComplete ? `<a class="btn btn-ghost btn-sm" href="/sieve" data-link>查看本轮总结</a>` : `<a class="btn btn-ghost btn-sm" href="/sieve" data-link>继续筛选</a>`) : `<button class="btn btn-primary btn-sm" type="button" data-action="restart-cycle">重新过一遍 ${icon('rotate')}</button>`}
      </div>
    </div>

    ${words.length ? `<div class="review-grid">
      ${words.map((w) => renderReviewCard(w)).join('')}
    </div>` : `<div class="empty-state">
      ${icon('check')}
      <h3>${finished ? '没有生词了' : '还没有标记生词'}</h3>
      <p>${finished ? '这一轮所有词都认识。可以重新过一遍，或去词库随便看看。' : '继续筛选，标记为「不认识」的词会集中到这里。'}</p>
    </div>`}
    ${words.length && roundComplete ? `<div class="review-footer">
      <span>看完这 ${words.length} 个词，就可以再筛一轮。</span>
      <button class="btn btn-primary" type="button" data-action="next-round">开始第 ${st.round + 1} 轮 ${icon('arrowRight')}</button>
    </div>` : ''}
  </div>`);
}

function renderReviewCard(w) {
  const meta = metaFor(w.id);
  const fav = Boolean(meta.favorite);
  const forms = allForms(w);
  return `<article class="review-card">
    <div class="review-card-head">
      <div>
        <h2 class="review-word${lengthClass(w.word)}">${esc(w.word)}</h2>
        <div class="review-ipa">${esc(w.ipa || '')}</div>
      </div>
      <button class="study-fav ${fav ? 'is-on' : ''}" type="button" data-action="toggle-favorite" data-id="${w.id}" aria-label="${fav ? '取消收藏' : '收藏'}">${icon('star')}</button>
    </div>
    <div class="review-meta">
      <span class="pill pill-accent">${sublistName(w.sublist)}</span>
      ${(w.pos || []).map((p) => `<span class="pill">${esc(p)}</span>`).join('')}
      <span class="pill pill-terra">第 ${meta.lastRound || S.stats.round} 轮加入</span>
    </div>
    <p class="review-zh">${esc(w.zh)}</p>
    ${w.definition ? `<p class="review-def">${esc(w.definition)}</p>` : ''}
    <div class="example-card">
      <div class="example-label">${icon('sparkles')} Example</div>
      <p class="example-en">${highlightExample(w)}</p>
      ${w.exampleZh ? `<p class="example-zh">${esc(w.exampleZh)}</p>` : ''}
    </div>
    ${forms.length || w.family?.length || w.collocations?.length ? `<details class="review-extra">
      <summary>词形 / 词族 / 搭配</summary>
      ${forms.length ? `<div class="chip-row" style="margin-top:10px">${forms.map((f) => `<span class="mini-chip">${esc(f)}</span>`).join('')}</div>` : ''}
      ${w.family?.length ? `<div class="chip-row" style="margin-top:8px">${w.family.slice(0, 5).map((f) => `<span class="mini-chip">${esc(f.word)} <small>${esc(f.zh.split('；')[0])}</small></span>`).join('')}</div>` : ''}
      ${w.collocations?.length ? `<div class="chip-row" style="margin-top:8px">${w.collocations.map((c) => `<span class="mini-chip" title="${esc(c.zh)}">${esc(c.phrase)}</span>`).join('')}</div>` : ''}
    </details>` : ''}
  </article>`;
}

/* ---------------- browse ---------------- */

const browseState = {
  q: '',
  status: 'all',
  sublist: 'all',
  sort: 'default',
  lastQuery: '',
};

function applyBrowseQueryOnce() {
  const qs = window.location.search;
  if (browseState.lastQuery === qs) return;
  browseState.lastQuery = qs;
  const params = new URLSearchParams(qs);
  if (params.get('sublist')) browseState.sublist = params.get('sublist');
  if (params.get('status')) browseState.status = params.get('status');
  if (params.get('q')) browseState.q = params.get('q');
}

function renderBrowse() {
  if (!S.ready) return renderLoading();
  applyBrowseQueryOnce();
  const statusOptions = [
    ['all', '全部'],
    ['pending', '待筛'],
    ['unknown', '生词'],
    ['known', '认识'],
    ['favorite', '收藏'],
  ];
  setView(`<div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">Word Library</div>
        <h1 class="page-title">570 个学术词。</h1>
        <p class="page-sub">按状态查看词库。待筛是这一轮还没过的，生词是筛出来准备下一轮的。</p>
      </div>
    </div>
    <div class="browse-toolbar">
      <label class="search-field">
        ${icon('search')}
        <input id="browse-search" type="search" value="${esc(browseState.q)}" placeholder="搜索单词、释义或例句…" autocomplete="off" spellcheck="false" aria-label="搜索单词" />
      </label>
      <div class="filter-chips" role="group" aria-label="按状态筛选">
        ${statusOptions.map(([key, label]) => `<button class="chip-btn ${browseState.status === key ? 'is-active' : ''}" type="button" data-action="browse-status" data-status="${key}">${label}</button>`).join('')}
      </div>
      <select class="select-field" id="browse-sublist" aria-label="按分表筛选">
        <option value="all" ${browseState.sublist === 'all' ? 'selected' : ''}>全部分表</option>
        ${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${String(browseState.sublist) === String(n) ? 'selected' : ''}>Sublist ${n}</option>`).join('')}
      </select>
      <select class="select-field" id="browse-sort" aria-label="排序">
        <option value="default" ${browseState.sort === 'default' ? 'selected' : ''}>默认顺序</option>
        <option value="alpha" ${browseState.sort === 'alpha' ? 'selected' : ''}>字母顺序</option>
        <option value="sublist" ${browseState.sort === 'sublist' ? 'selected' : ''}>按分表</option>
      </select>
    </div>
    <div class="browse-meta"><span id="browse-count"></span><span class="muted">点击单词查看详情</span></div>
    <div class="browse-grid" id="browse-list"></div>
  </div>`);
  renderBrowseList();
  const search = $('#browse-search');
  if (search) {
    search.addEventListener('input', (e) => {
      browseState.q = e.target.value;
      renderBrowseList();
    });
  }
}

function renderBrowseList() {
  const list = $('#browse-list');
  const count = $('#browse-count');
  if (!list) return;
  const q = browseState.q.trim().toLowerCase();
  let words = S.words.filter((w) => {
    if (browseState.sublist !== 'all' && String(w.sublist) !== String(browseState.sublist)) return false;
    const status = wordStatus(w.id);
    if (browseState.status === 'favorite') {
      if (!metaFor(w.id).favorite) return false;
    } else if (browseState.status !== 'all' && status !== browseState.status) return false;
    if (!q) return true;
    return [w.word, w.zh, w.definition, w.example, w.exampleZh].some((field) => String(field || '').toLowerCase().includes(q));
  });
  if (browseState.sort === 'alpha') words = [...words].sort((a, b) => a.word.localeCompare(b.word));
  else if (browseState.sort === 'sublist') words = [...words].sort((a, b) => a.sublist - b.sublist || a.word.localeCompare(b.word));
  if (count) count.innerHTML = `显示 <strong>${words.length}</strong> / ${S.words.length} 个词`;
  if (!words.length) {
    list.innerHTML = `<div class="empty-state" style="grid-column:1/-1">${icon('search')}<h3>没有匹配的词</h3><p>换个关键词，或清空筛选条件。</p></div>`;
    return;
  }
  list.innerHTML = words.map((w) => {
    const status = wordStatus(w.id);
    const info = statusInfo(status);
    const meta = metaFor(w.id);
    return `<button class="word-card" type="button" data-action="open-word" data-id="${w.id}">
      <div class="wc-top">
        <span class="wc-word">${esc(w.word)}</span>
        <span class="wc-sub"><span class="status-dot ${info.cls}"></span>${sublistName(w.sublist)}</span>
      </div>
      <div class="wc-sub"><span>${esc(w.ipa || '')}</span>${meta.favorite ? `<span class="wc-fav">${icon('star')}</span>` : ''}</div>
      <div class="wc-zh">${esc(w.zh)}</div>
      <div class="wc-foot"><span class="pill status-pill ${info.cls}">${info.label}</span>${meta.unknownCount ? `<span class="muted" style="font-size:10px">筛出 ${meta.unknownCount} 次</span>` : ''}</div>
    </button>`;
  }).join('');
}

function openWord(wordId) {
  const w = S.wordMap.get(Number(wordId));
  if (!w) return;
  const meta = metaFor(w.id);
  const status = wordStatus(w.id);
  const info = statusInfo(status);
  const dialog = $('#word-dialog');
  const content = $('#word-dialog-content');
  const fav = Boolean(meta.favorite);
  const forms = allForms(w);
  content.innerHTML = `<button class="dialog-close" type="button" data-action="dialog-close" aria-label="关闭">${icon('close')}</button>
    <div class="detail-head">
      <div>
        <h2 class="detail-word${lengthClass(w.word)}">${esc(w.word)}</h2>
        <div class="detail-ipa">${esc(w.ipa || '')}</div>
        <div class="pos-tags">${(w.pos || []).map((p) => `<span class="pos-tag">${esc(p)}</span>`).join('')}</div>
      </div>
      <button class="study-fav ${fav ? 'is-on' : ''}" type="button" data-action="toggle-favorite" data-id="${w.id}" aria-label="${fav ? '取消收藏' : '收藏'}">${icon('star')}</button>
    </div>
    <div class="review-meta" style="margin-top:14px">${statusPill(status)}${meta.lastDecision ? `<span class="pill">第 ${meta.lastRound} 轮 · ${meta.lastDecision === 'known' ? '认识' : '生词'}</span>` : ''}</div>
    <p class="detail-zh">${esc(w.zh)}</p>
    ${w.definition ? `<p class="detail-def">${esc(w.definition)}</p>` : ''}
    <div class="example-card detail-example">
      <div class="example-label">${icon('sparkles')} Example · ${sublistName(w.sublist)}</div>
      <p class="example-en">${highlightExample(w)}</p>
      ${w.exampleZh ? `<p class="example-zh">${esc(w.exampleZh)}</p>` : ''}
    </div>
    ${forms.length ? `<div class="extra-block" style="margin-top:14px"><h3>词形变化</h3><div class="chip-row">${forms.map((f) => `<span class="mini-chip">${esc(f)}</span>`).join('')}</div></div>` : ''}
    ${w.family?.length ? `<div class="extra-block" style="margin-top:10px"><h3>词族</h3><div class="chip-row">${w.family.map((f) => `<span class="mini-chip">${esc(f.word)} <small>${esc(f.zh.split('；')[0])}</small></span>`).join('')}</div></div>` : ''}
    ${w.collocations?.length ? `<div class="extra-block" style="margin-top:10px"><h3>常见搭配</h3><div class="chip-row">${w.collocations.map((c) => `<span class="mini-chip" title="${esc(c.zh)}">${esc(c.phrase)}</span>`).join('')}</div></div>` : ''}
    <div class="detail-actions">
      <button class="btn btn-ghost" type="button" data-action="dialog-favorite" data-id="${w.id}">${fav ? '取消收藏' : '收藏'}</button>
      ${status === 'pending' ? `<a class="btn btn-primary" href="/sieve" data-link data-action="dialog-close-link">去筛选</a>` : ''}
      ${status === 'unknown' ? `<a class="btn btn-primary" href="/review" data-link data-action="dialog-close-link">看全部生词</a>` : ''}
    </div>`;
  if (!dialog.open) dialog.showModal();
}

function closeWordDialog() {
  const dialog = $('#word-dialog');
  if (dialog?.open) dialog.close();
}

function confirmDialog({ title, message, confirmText = '确认', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    const dialog = $('#confirm-dialog');
    const inner = $('#confirm-inner');
    inner.innerHTML = `<h2>${esc(title)}</h2><p>${esc(message)}</p>
      <div class="confirm-actions">
        <button class="btn btn-ghost btn-sm" type="submit" value="cancel">${esc(cancelText)}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" type="submit" value="confirm">${esc(confirmText)}</button>
      </div>`;
    const onClose = () => {
      dialog.removeEventListener('close', onClose);
      resolve(dialog.returnValue === 'confirm');
    };
    dialog.addEventListener('close', onClose);
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
}

/* ---------------- stats ---------------- */

function renderStats() {
  if (!S.ready) return renderLoading();
  const st = S.stats;
  const recent = (S.state.recent || []).slice(0, 12).map(recentItem).join('');
  const statuses = st.wordCounts || {};
  const total = st.total;
  const rounds = st.rounds || [];

  setView(`<div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">Sieve Analytics</div>
        <h1 class="page-title">越筛越少。</h1>
        <p class="page-sub">这里记录每个周期、每一轮从多少词里筛出了多少生词。没有每日任务，也没有复习计划。</p>
      </div>
      <a class="btn btn-ghost btn-sm" href="/api/export" download>${icon('download')} 导出进度</a>
    </div>

    <div class="stats-grid">
      ${statCard({ label: '当前轮次', value: st.round, unit: `轮 / 周期 ${st.cycle}`, note: st.status === 'active' ? '正在筛选' : st.status === 'round-complete' ? '等待下一轮' : '已清空', iconName: 'layers', tone: 'accent' })}
      ${statCard({ label: '本轮已筛', value: st.roundDone, unit: `/ ${st.roundTotal}`, note: `${st.roundPercent}% 完成`, iconName: 'target', tone: 'gold' })}
      ${statCard({ label: '当前生词', value: st.unknownCount, unit: '个', note: `累计筛出 ${st.totals.unknown} 次`, iconName: 'book', tone: 'terra' })}
      ${statCard({ label: '累计决策', value: st.totals.decisions, unit: '次', note: `认识率 ${st.knownRate}%`, iconName: 'chart' })}
    </div>

    <div class="stats-split">
      <div class="card heat-card">
        <div class="heat-head"><div><h2>筛选漏斗</h2><p>从 570 个词开始，每一轮只保留上一轮标记的生词。</p></div></div>
        ${funnelHtml()}
      </div>
      <div class="card accuracy-card">
        <h2>词库状态</h2>
        <p class="muted" style="margin:4px 0 0;font-size:11px">当前这一轮里，每个词处在什么位置。</p>
        <div class="status-donut">
          ${ringHtml(pct(statuses.known || 0, total), 'ring', 7)}
          <div class="ring-center"><strong>${statuses.known || 0}</strong><span>本轮认识</span></div>
        </div>
        <div class="status-legend" style="justify-content:center">
          <div><i class="legend-pending"></i>待筛 ${statuses.pending || 0}</div>
          <div><i class="legend-unknown"></i>生词 ${statuses.unknown || 0}</div>
          <div><i class="legend-known"></i>认识 ${statuses.known || 0}</div>
          <div><i class="legend-unseen"></i>未筛 ${statuses.unseen || 0}</div>
        </div>
      </div>
    </div>

    <div class="card stats-section-card">
      <h2>轮次记录</h2>
      <p>当前周期共 ${rounds.length} 轮${rounds.length ? `，第 ${rounds[rounds.length - 1].round} 轮${rounds[rounds.length - 1].status === 'active' ? '进行中' : '已结束'}` : ''}。</p>
      <div class="round-table">
        <div class="round-table-row head">
          <span>轮次</span><span>筛选数</span><span>认识</span><span>生词</span><span>用时</span><span>状态</span>
        </div>
        ${rounds.length ? rounds.map((r) => `<div class="round-table-row">
          <span>第 ${r.round} 轮</span>
          <span>${r.total}</span>
          <span>${r.known}</span>
          <span>${r.unknown}</span>
          <span>${formatDuration(r.durationMs)}</span>
          <span><span class="pill ${r.status === 'active' ? 'pill-accent' : r.unknown === 0 ? 'pill-accent' : 'pill-terra'}">${roundStatusLabel(r)}</span></span>
        </div>`).join('') : `<div class="empty-state" style="padding:26px 10px;border:0"><p>完成第一轮后，这里会出现筛选记录。</p></div>`}
      </div>
    </div>

    <div class="card stats-section-card">
      <h2>最近决策</h2>
      <p>最近 ${Math.min(12, (S.state.recent || []).length)} 次「认识 / 不认识」。</p>
      <div class="recent-list">${recent || '<div class="empty-state" style="padding:24px"><p>还没有筛选记录。</p></div>'}</div>
    </div>

    <p class="muted" style="margin:18px 2px;font-size:11px">当前周期开始于 ${esc(new Date(st.cycleStartedAt).toLocaleString('zh-CN'))} · 累计完成 ${st.totals.cyclesCompleted} 个周期</p>
  </div>`);
}

/* ---------------- settings ---------------- */

function networkRows() {
  const addresses = S.network?.addresses || [];
  if (!addresses.length) return `<div class="url-row"><span class="url-kind">本机</span><code>${esc(window.location.origin)}</code><button class="copy-btn" type="button" data-action="copy-url" data-url="${esc(window.location.origin)}" aria-label="复制">${icon('copy')}</button></div>`;
  return addresses.map((a) => {
    const kind = a.kind === 'tailscale' ? 'Tailscale' : a.kind === 'lan' ? '局域网' : '网络';
    return `<div class="url-row">
      <span class="url-kind">${kind}</span>
      <code>${esc(a.url)}</code>
      <button class="copy-btn" type="button" data-action="copy-url" data-url="${esc(a.url)}" aria-label="复制地址">${icon('copy')}</button>
    </div>`;
  }).join('');
}

function renderSettings() {
  if (!S.ready) return renderLoading();
  const settings = S.state.settings;
  const mode = themeMode();
  setView(`<div class="page page-narrow">
    <div class="page-head">
      <div>
        <div class="eyebrow">Settings</div>
        <h1 class="page-title">按自己的节奏来。</h1>
        <p class="page-sub">这里没有每日目标。你只需要决定：多快过、要不要先看释义、下一轮顺序要不要打乱。</p>
      </div>
    </div>

    <div class="settings-grid">
      <div class="card setting-card">
        <h2>${icon('layers')} 筛选偏好</h2>
        <p>这些设置会影响筛选时的体验，不会限制你每天必须学多少。</p>
        <div class="setting-row">
          <div class="setting-copy"><strong>自动朗读</strong><span>进入下一张卡时自动播放英文发音。</span></div>
          <label class="switch"><input type="checkbox" id="auto-speak" ${settings.autoSpeak ? 'checked' : ''} aria-label="自动朗读"><span></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>直接显示释义</strong><span>默认打开中文和例句，适合快速浏览而不是回忆。</span></div>
          <label class="switch"><input type="checkbox" id="reveal-default" ${settings.revealByDefault ? 'checked' : ''} aria-label="直接显示释义"><span></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>下一轮打乱顺序</strong><span>每轮生词默认按原顺序出现，开启后随机排序。</span></div>
          <label class="switch"><input type="checkbox" id="shuffle-rounds" ${settings.shuffleRounds ? 'checked' : ''} aria-label="下一轮打乱顺序"><span></span></label>
        </div>
      </div>

      <div class="card setting-card">
        <h2>${icon('sparkles')} 外观与安装</h2>
        <p>选择适合当前环境的阅读主题。手机可以添加到主屏幕，像 App 一样打开。</p>
        <div class="setting-row">
          <div class="setting-copy"><strong>主题</strong><span>跟随系统，或固定浅色 / 深色。</span></div>
          <div class="segmented theme-seg" role="group" aria-label="主题">
            <button type="button" class="${mode === 'light' ? 'is-active' : ''}" data-action="set-theme" data-theme-mode="light">浅色</button>
            <button type="button" class="${mode === 'dark' ? 'is-active' : ''}" data-action="set-theme" data-theme-mode="dark">深色</button>
            <button type="button" class="${mode === 'auto' ? 'is-active' : ''}" data-action="set-theme" data-theme-mode="auto">自动</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>安装到主屏幕</strong><span>像 App 一样打开，适合手机和 iPad。</span></div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="install">安装</button>
        </div>
        <div class="install-note">${icon('info')} iPhone / iPad 请在 Safari 分享菜单中选择「添加到主屏幕」。</div>
      </div>

      <div class="card setting-card">
        <h2>${icon('wifi')} 访问地址</h2>
        <p>只要设备在同一个局域网，或登录了同一个 Tailscale 网络，就可以打开下面任一地址。</p>
        <div class="url-list">${networkRows()}</div>
        <div class="install-note">${icon('info')} 当前页面地址：${esc(window.location.origin)}</div>
      </div>

      <div class="card setting-card">
        <h2>${icon('layers')} 数据</h2>
        <p>进度实时写入这台 Mac 的 data/progress.json。筛完一轮后可以随时导出备份。</p>
        <div class="setting-row">
          <div class="setting-copy"><strong>导出筛选进度</strong><span>下载包含轮次、决策、生词和设置的 JSON。</span></div>
          <a class="btn btn-ghost btn-sm" href="/api/export" download>${icon('download')} 导出</a>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>重新开始筛选</strong><span>从第 1 轮重新过 570 个词。已完成轮次和收藏保留，当前未完成轮次会放弃。</span></div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="restart-cycle" style="color:var(--terracotta)">重新开始</button>
        </div>
        <div class="setting-row">
          <div class="setting-copy"><strong>清空全部记录</strong><span>清空轮次、生词、收藏和设置，恢复到第一次打开的状态。</span></div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="reset-all" style="color:var(--danger)">清空</button>
        </div>
      </div>
    </div>

    <div class="card setting-card" style="margin-top:16px">
      <h2>${icon('info')} 关于</h2>
      <ul class="about-list">
        <li><strong>怎么用</strong>：第 1 轮先快速过 570 个词，只判断「认识 / 不认识」。不认识的词进入第 2 轮，再筛一次，直到没有生词。</li>
        <li><strong>词表</strong>：Academic Word List（Averil Coxhead, 2000），570 个词族，10 个分表。</li>
        <li><strong>释义与例句</strong>：中文释义参考公开 AWL 学习词表（CC BY 4.0）；英文释义、例句、音标与翻译取自公开词典查询（WordNet / Collins / Oxford），仅供个人学习使用。</li>
        <li><strong>同步方式</strong>：没有账号，也没有云端。进度写在这台 Mac 的本地文件，通过局域网或 Tailscale 访问时自动共享同一份状态。</li>
        <li><strong>版本</strong>：AWL 570 · 筛选轮次版。服务时间 ${esc(new Date(S.lastBootstrap || Date.now()).toLocaleString('zh-CN'))}。</li>
      </ul>
    </div>

    <p class="muted" style="margin:20px 2px;font-size:11px">每做一次判断都会立即保存。换手机、换电脑，都会从同一个待筛词继续。</p>
  </div>`);
}

/* ---------------- actions ---------------- */

async function undoLast() {
  if (screen.busy) return;
  screen.busy = true;
  try {
    const r = await api('/api/sieve/undo', { method: 'POST' });
    applyRound(r);
    screen.active = false;
    initScreen();
    toast('已撤销上一个判断');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    screen.busy = false;
  }
}

async function toggleFavorite(wordId) {
  const id = Number(wordId);
  const meta = metaFor(id);
  const favorite = !meta.favorite;
  try {
    const r = await api('/api/favorite', { method: 'POST', body: { wordId: id, favorite } });
    S.state.words[String(id)] = r.wordMeta;
    S.stats = r.stats;
    updateChrome();
    if (currentPath() === '/sieve') renderScreen();
    else if (currentPath() === '/review') renderReview();
    else if (currentPath() === '/browse') {
      renderBrowseList();
      if ($('#word-dialog')?.open) openWord(id);
    } else if (currentPath() === '/stats') renderStats();
    toast(favorite ? '已收藏' : '已取消收藏');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function startNextRound() {
  try {
    const r = await api('/api/sieve/next-round', { method: 'POST' });
    applyRound(r);
    screen.active = false;
    screen.initToken++;
    navigate('/sieve');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function restartCycle() {
  const ok = await confirmDialog({
    title: '重新开始筛选？',
    message: '会从第 1 轮重新过 570 个词。已完成轮次和收藏会保留，当前未完成的轮次会放弃。',
    confirmText: '重新开始',
    danger: true,
  });
  if (!ok) return;
  try {
    const r = await api('/api/sieve/restart', { method: 'POST' });
    applyRound(r);
    screen.active = false;
    screen.initToken++;
    navigate('/sieve');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function resetAll() {
  const ok = await confirmDialog({
    title: '清空全部记录？',
    message: '会删除所有轮次、生词、收藏和设置，恢复到第一次打开的状态。此操作无法撤销。',
    confirmText: '全部清空',
    danger: true,
  });
  if (!ok) return;
  try {
    await api('/api/reset', { method: 'POST', body: { scope: 'all' } });
    await syncBootstrap();
    screen.active = false;
    toast('全部记录已清空');
    navigate('/');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function handleAction(action, el) {
  switch (action) {
    case 'retry':
      window.location.reload();
      break;

    case 'reveal':
      if (!screen.word) return;
      screen.revealed = !screen.revealed;
      renderScreen();
      break;

    case 'decide':
      await decideSieve(el.dataset.known === 'true');
      break;

    case 'speak':
      if (screen.word) speakWord(screen.word.word);
      break;

    case 'toggle-favorite':
      await toggleFavorite(el.dataset.id);
      break;

    case 'next-round':
      await startNextRound();
      break;

    case 'undo':
      await undoLast();
      break;

    case 'restart-cycle':
      await restartCycle();
      break;

    case 'reset-all':
      await resetAll();
      break;

    case 'open-word':
      openWord(el.dataset.id);
      break;

    case 'dialog-close':
      closeWordDialog();
      break;

    case 'dialog-favorite':
      await toggleFavorite(el.dataset.id);
      break;

    case 'dialog-close-link':
      closeWordDialog();
      break;

    case 'browse-status':
      browseState.status = el.dataset.status;
      $$('.chip-btn[data-action="browse-status"]').forEach((b) => b.classList.toggle('is-active', b === el));
      renderBrowseList();
      break;

    case 'set-theme':
      setTheme(el.dataset.themeMode);
      $$('.theme-seg button').forEach((b) => b.classList.toggle('is-active', b === el));
      break;

    case 'copy-url':
      try {
        await navigator.clipboard.writeText(el.dataset.url);
        toast('地址已复制');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = el.dataset.url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('地址已复制');
      }
      break;

    case 'install':
      if (window.__awlInstallPrompt) {
        window.__awlInstallPrompt.prompt();
        const choice = await window.__awlInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') toast('已添加到主屏幕');
        window.__awlInstallPrompt = null;
      } else {
        toast('请使用浏览器菜单中的「添加到主屏幕」');
      }
      break;

    default:
      break;
  }
}

/* ---------------- events ---------------- */

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-link]');
  if (link) {
    const href = link.getAttribute('href');
    if (href && href.startsWith('/')) {
      e.preventDefault();
      if (link.dataset.action === 'dialog-close-link') closeWordDialog();
      navigate(href);
      return;
    }
  }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  e.preventDefault();
  handleAction(el.dataset.action, el).catch((err) => toast(err.message || '操作失败', 'error'));
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'browse-sublist') {
    browseState.sublist = e.target.value;
    renderBrowseList();
  } else if (e.target.id === 'browse-sort') {
    browseState.sort = e.target.value;
    renderBrowseList();
  } else if (['auto-speak', 'reveal-default', 'shuffle-rounds'].includes(e.target.id)) {
    const key = e.target.id === 'auto-speak' ? 'autoSpeak' : e.target.id === 'reveal-default' ? 'revealByDefault' : 'shuffleRounds';
    try {
      const r = await api('/api/settings', { method: 'POST', body: { [key]: e.target.checked } });
      S.state.settings = r.settings;
      S.stats = r.stats;
      toast(e.target.checked ? '已开启' : '已关闭');
    } catch (err) {
      e.target.checked = !e.target.checked;
      toast(err.message, 'error');
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (currentPath() !== '/sieve') return;
  const tag = (e.target?.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag) || e.target?.isContentEditable) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ($('#word-dialog')?.open || $('#confirm-dialog')?.open) return;
  if (!screen.active || !screen.word || screen.busy) return;

  if (e.key === '1' || e.key.toLowerCase() === 'k' || e.key === 'ArrowLeft') {
    e.preventDefault();
    decideSieve(true);
  } else if (e.key === '2' || e.key.toLowerCase() === 'u' || e.key === 'ArrowRight') {
    e.preventDefault();
    decideSieve(false);
  } else if (e.code === 'Space') {
    e.preventDefault();
    screen.revealed = !screen.revealed;
    renderScreen();
  } else if (e.key.toLowerCase() === 'a') {
    e.preventDefault();
    speakWord(screen.word.word);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    undoLast();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    screen.active = false;
    navigate('/');
  }
});

$('#theme-toggle')?.addEventListener('click', toggleTheme);
$('#word-dialog')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeWordDialog();
});

window.addEventListener('online', () => {
  const banner = $('#offline-banner');
  if (banner) banner.hidden = true;
});
window.addEventListener('offline', () => {
  const banner = $('#offline-banner');
  if (banner) banner.hidden = false;
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__awlInstallPrompt = e;
});

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.ready) return;
  if (Date.now() - S.lastSync < 15_000) return;
  try {
    const data = await api('/api/bootstrap');
    applyBootstrap(data);
    if (currentPath() === '/sieve' && screen.active && !screen.busy) {
      if (data.stats.status !== 'active') {
        screen.word = null;
        renderRoundSummary();
      } else if (data.next?.wordId && data.next.wordId !== screen.word?.id) {
        screen.word = S.wordMap.get(data.next.wordId) || null;
        screen.revealed = Boolean(S.state.settings.revealByDefault);
        screen.startedAt = Date.now();
        renderScreen();
      }
    } else {
      renderRoute();
    }
  } catch {
    /* offline banner handles this */
  }
});

/* ---------------- router / boot ---------------- */

function renderRoute() {
  let path = currentPath();
  if (path === '/study') {
    window.history.replaceState({}, '', '/sieve');
    path = '/sieve';
  }
  if (path === '/quiz') {
    window.history.replaceState({}, '', '/review');
    path = '/review';
  }
  S.route = path;
  if (path !== '/sieve') {
    screen.active = false;
    screen.initToken++;
  }

  const titles = {
    '/': 'AWL 570 · 层层筛选',
    '/sieve': '筛选 · AWL 570',
    '/review': '生词 · AWL 570',
    '/browse': '词库 · AWL 570',
    '/stats': '统计 · AWL 570',
    '/settings': '设置 · AWL 570',
  };
  document.title = titles[path] || 'AWL 570';
  document.body.classList.toggle('focus-mode', path === '/sieve');
  setActiveNav(path);
  window.scrollTo(0, 0);

  if (!S.ready) {
    renderLoading();
    return;
  }

  if (path === '/' || path === '') renderHome();
  else if (path === '/sieve') renderScreen();
  else if (path === '/review') renderReview();
  else if (path === '/browse') renderBrowse();
  else if (path === '/stats') renderStats();
  else if (path === '/settings') renderSettings();
  else {
    setView(`<div class="card error-card page"><div class="eyebrow">404</div><h1>这一页不在词表里</h1><p>回到首页，继续筛选。</p><a class="btn btn-primary" href="/" data-link>回到首页</a></div>`);
  }
}

window.addEventListener('popstate', renderRoute);

async function boot() {
  const themeParam = new URLSearchParams(window.location.search).get('theme');
  applyTheme(['light', 'dark', 'auto'].includes(themeParam) ? themeParam : themeMode());
  const banner = $('#offline-banner');
  if (banner) banner.hidden = navigator.onLine;
  try {
    const data = await api('/api/bootstrap');
    applyBootstrap(data);
    renderRoute();
  } catch (err) {
    renderError(err);
  }
}

boot();
