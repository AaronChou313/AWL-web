import fs from 'node:fs';
import path from 'node:path';

export const APP_VERSION = 2;
export const TOTAL_WORDS = 570;

const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = process.env.APP_TZ || 'Asia/Shanghai';

const DEFAULT_SETTINGS = {
  autoSpeak: false,
  revealByDefault: false,
  shuffleRounds: false,
};

const ALL_IDS = Array.from({ length: TOTAL_WORDS }, (_, i) => i + 1);

function dateKey(ts = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ts));
}

function baseWordMeta(now = Date.now()) {
  return {
    knownCount: 0,
    unknownCount: 0,
    lastDecision: null,
    lastRound: 0,
    lastAt: 0,
    favorite: false,
    firstSeenAt: now,
  };
}

function defaultState() {
  const now = Date.now();
  return {
    version: APP_VERSION,
    createdAt: now,
    updatedAt: now,
    settings: { ...DEFAULT_SETTINGS },
    sieve: {
      cycle: 1,
      status: 'active', // active | round-complete | finished
      round: 1,
      queue: [...ALL_IDS],
      index: 0,
      decisions: {},
      cycleStartedAt: now,
      roundStartedAt: now,
      roundFinishedAt: null,
      finishedAt: null,
      undo: null,
    },
    words: {},
    history: [],
    totals: {
      decisions: 0,
      known: 0,
      unknown: 0,
      reveals: 0,
      cyclesStarted: 1,
      cyclesCompleted: 0,
    },
    recent: [],
  };
}

function asSetIds(value) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(value)) return out;
  for (const raw of value) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1 || id > TOTAL_WORDS || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function normalizeWordMeta(raw) {
  const meta = { ...baseWordMeta(), ...(raw && typeof raw === 'object' ? raw : {}) };
  meta.knownCount = Math.max(0, Number(meta.knownCount) || 0);
  meta.unknownCount = Math.max(0, Number(meta.unknownCount) || 0);
  meta.lastDecision = meta.lastDecision === 'known' || meta.lastDecision === 'unknown' ? meta.lastDecision : null;
  meta.lastRound = Math.max(0, Number(meta.lastRound) || 0);
  meta.lastAt = Math.max(0, Number(meta.lastAt) || 0);
  meta.favorite = Boolean(meta.favorite);
  return meta;
}

function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h) => h && Number.isFinite(Number(h.round)) && Number.isFinite(Number(h.total)))
    .map((h) => ({
      cycle: Math.max(1, Number(h.cycle) || 1),
      round: Math.max(1, Number(h.round) || 1),
      total: Math.max(0, Number(h.total) || 0),
      known: Math.max(0, Number(h.known) || 0),
      unknown: Math.max(0, Number(h.unknown) || 0),
      startedAt: Number(h.startedAt) || 0,
      finishedAt: Number(h.finishedAt) || 0,
      durationMs: Math.max(0, Number(h.durationMs) || 0),
      status: h.status === 'active' ? 'active' : 'complete',
    }))
    .slice(-200);
}

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const state = {
    ...base,
    createdAt: Number(raw.createdAt) || base.createdAt,
    updatedAt: Number(raw.updatedAt) || base.updatedAt,
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
    words: raw.words && typeof raw.words === 'object' ? raw.words : {},
    history: normalizeHistory(raw.history),
    totals: { ...base.totals, ...(raw.totals || {}) },
    recent: Array.isArray(raw.recent) ? raw.recent.slice(0, 100) : [],
    sieve: { ...base.sieve, ...(raw.sieve || {}) },
  };
  state.settings.autoSpeak = Boolean(state.settings.autoSpeak);
  state.settings.revealByDefault = Boolean(state.settings.revealByDefault);
  state.settings.shuffleRounds = Boolean(state.settings.shuffleRounds);

  const s = state.sieve;
  s.cycle = Math.max(1, Number(s.cycle) || 1);
  s.round = Math.max(1, Number(s.round) || 1);
  s.queue = asSetIds(s.queue);
  if (!s.queue.length) s.queue = [...ALL_IDS];
  s.index = Math.max(0, Math.min(s.queue.length, Number(s.index) || 0));
  s.status = ['active', 'round-complete', 'finished'].includes(s.status) ? s.status : 'active';
  s.cycleStartedAt = Number(s.cycleStartedAt) || Date.now();
  s.roundStartedAt = Number(s.roundStartedAt) || Date.now();
  s.roundFinishedAt = Number(s.roundFinishedAt) || null;
  s.finishedAt = Number(s.finishedAt) || null;
  s.undo = s.undo && Number.isInteger(Number(s.undo.wordId)) ? s.undo : null;
  s.decisions = s.decisions && typeof s.decisions === 'object' ? s.decisions : {};

  for (const [key, value] of Object.entries(s.decisions)) {
    const id = Number(key);
    if (!Number.isInteger(id) || id < 1 || id > TOTAL_WORDS) {
      delete s.decisions[key];
      continue;
    }
    s.decisions[key] = {
      known: Boolean(value?.known),
      at: Number(value?.at) || 0,
      revealed: Boolean(value?.revealed),
      migrated: Boolean(value?.migrated),
    };
  }

  for (const [key, value] of Object.entries(state.words)) {
    const id = Number(key);
    if (!Number.isInteger(id) || id < 1 || id > TOTAL_WORDS) {
      delete state.words[key];
      continue;
    }
    state.words[key] = normalizeWordMeta(value);
  }
  state.totals.decisions = Math.max(0, Number(state.totals.decisions) || 0);
  state.totals.known = Math.max(0, Number(state.totals.known) || 0);
  state.totals.unknown = Math.max(0, Number(state.totals.unknown) || 0);
  state.totals.reveals = Math.max(0, Number(state.totals.reveals) || 0);
  state.totals.cyclesStarted = Math.max(1, Number(state.totals.cyclesStarted) || 1);
  state.totals.cyclesCompleted = Math.max(0, Number(state.totals.cyclesCompleted) || 0);
  state.recent = state.recent
    .filter((r) => r && Number.isInteger(Number(r.wordId)))
    .map((r) => ({
      wordId: Number(r.wordId),
      known: Boolean(r.known),
      at: Number(r.at) || 0,
      round: Math.max(1, Number(r.round) || 1),
      revealed: Boolean(r.revealed),
      migrated: Boolean(r.migrated),
    }))
    .slice(0, 100);
  return state;
}

function migrateV1(raw) {
  const state = defaultState();
  const now = Date.now();
  state.createdAt = Number(raw.createdAt) || now;
  state.settings.autoSpeak = Boolean(raw.settings?.autoSpeak);
  state.sieve.cycleStartedAt = state.createdAt;
  state.sieve.roundStartedAt = state.createdAt;

  const oldStates = raw.wordStates && typeof raw.wordStates === 'object' ? raw.wordStates : {};
  const oldRecent = Array.isArray(raw.recent) ? raw.recent : [];
  const migratedRecent = [];

  for (const [key, ws] of Object.entries(oldStates)) {
    const id = Number(key);
    if (!Number.isInteger(id) || id < 1 || id > TOTAL_WORDS) continue;
    const favorite = Boolean(ws?.favorite);
    if (!ws?.seen) {
      if (favorite) state.words[key] = { ...baseWordMeta(), favorite };
      continue;
    }
    const known = ws.lastRating === 'good' || ws.lastRating === 'easy';
    const at = Number(ws.lastReviewed) || now;
    state.sieve.decisions[key] = { known, at, revealed: false, migrated: true };
    const meta = baseWordMeta(at);
    meta.favorite = favorite;
    meta.knownCount = known ? 1 : 0;
    meta.unknownCount = known ? 0 : 1;
    meta.lastDecision = known ? 'known' : 'unknown';
    meta.lastRound = 1;
    meta.lastAt = at;
    state.words[key] = meta;
    state.totals.decisions++;
    if (known) state.totals.known++;
    else state.totals.unknown++;
    migratedRecent.push({ wordId: id, known, at, round: 1, revealed: false, migrated: true });
  }

  for (const item of oldRecent) {
    const id = Number(item?.wordId);
    if (!Number.isInteger(id) || id < 1 || id > TOTAL_WORDS) continue;
    if (!migratedRecent.some((x) => x.at === Number(item.at) && x.wordId === id)) {
      migratedRecent.push({
        wordId: id,
        known: item.rating === 'good' || item.rating === 'easy',
        at: Number(item.at) || now,
        round: 1,
        revealed: false,
        migrated: true,
      });
    }
  }

  state.recent = migratedRecent.sort((a, b) => b.at - a.at).slice(0, 100);
  state.sieve.index = 0;
  // Reconcile is called after loading; it will skip migrated decisions and finish if needed.
  return state;
}

function roundStatsFromDecisions(queue, decisions) {
  let known = 0;
  let unknown = 0;
  for (const id of queue) {
    const d = decisions[id];
    if (!d) continue;
    if (d.known) known++;
    else unknown++;
  }
  return { known, unknown, done: known + unknown, total: queue.length };
}

export class StudyStore {
  constructor({ wordsFile, progressFile }) {
    this.wordsFile = wordsFile;
    this.progressFile = progressFile;
    this.words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
    if (!Array.isArray(this.words) || this.words.length !== TOTAL_WORDS) {
      throw new Error(`Expected ${TOTAL_WORDS} words, got ${this.words?.length}`);
    }
    this.byId = new Map(this.words.map((w) => [w.id, w]));
    this.state = null;
    this.migrated = false;
    this.lastBackupDay = null;
    this.load();
    this.reconcile();
  }

  load() {
    let raw = null;
    let missing = false;
    try {
      raw = JSON.parse(fs.readFileSync(this.progressFile, 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') missing = true;
      else console.error('[store] could not read progress, starting fresh:', err.message);
    }
    if (raw && raw.version === APP_VERSION && raw.sieve) {
      this.state = normalizeState(raw);
    } else if (raw && raw.version !== APP_VERSION) {
      console.log(`[store] migrating progress v${raw.version || 1} -> v${APP_VERSION}`);
      this.state = migrateV1(raw);
      this.migrated = true;
    } else {
      this.state = defaultState();
      this.migrated = true;
    }
    if (missing) this.migrated = true;
    if (this.migrated) {
      this.saveNow();
      if (raw && raw.version !== APP_VERSION) {
        const archive = path.join(path.dirname(this.progressFile), `progress.v${raw.version || 1}.migrated.json`);
        try {
          fs.writeFileSync(archive, JSON.stringify(raw, null, 2));
        } catch (err) {
          console.error('[store] migration archive failed:', err.message);
        }
      }
    }
  }

  reconcile() {
    const s = this.state.sieve;
    if (!s) return;
    if (s.status === 'active') {
      const stats = roundStatsFromDecisions(s.queue, s.decisions);
      if (stats.done >= s.queue.length && s.queue.length > 0) {
        this.finishRound();
        this.saveNow();
      }
    }
  }

  saveNow() {
    fs.mkdirSync(path.dirname(this.progressFile), { recursive: true });
    if (fs.existsSync(this.progressFile) && this.lastBackupDay !== dateKey()) {
      try {
        const backupDir = path.join(path.dirname(this.progressFile), 'backups');
        fs.mkdirSync(backupDir, { recursive: true });
        fs.copyFileSync(this.progressFile, path.join(backupDir, `progress-${dateKey()}.json`));
        this.lastBackupDay = dateKey();
      } catch (err) {
        console.error('[store] backup failed:', err.message);
      }
    }
    const tmp = `${this.progressFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, this.progressFile);
  }

  get wordCount() {
    return this.words.length;
  }

  nextWordId() {
    const s = this.state.sieve;
    if (s.status !== 'active') return null;
    while (s.index < s.queue.length && s.decisions[String(s.queue[s.index])]) {
      s.index++;
    }
    return s.index < s.queue.length ? s.queue[s.index] : null;
  }

  peekNextWordId() {
    const s = this.state.sieve;
    if (s.status !== 'active') return null;
    let i = s.index;
    while (i < s.queue.length && s.decisions[String(s.queue[i])]) i++;
    return i < s.queue.length ? s.queue[i] : null;
  }

  roundStats() {
    return roundStatsFromDecisions(this.state.sieve.queue, this.state.sieve.decisions);
  }

  decisionFor(id) {
    return this.state.sieve.decisions[String(id)] || null;
  }

  wordMeta(id) {
    return normalizeWordMeta(this.state.words[String(id)]);
  }

  currentUnknownIds() {
    const s = this.state.sieve;
    if (s.status === 'finished') return [];
    return s.queue.filter((id) => {
      const d = s.decisions[String(id)];
      return d && !d.known;
    });
  }

  getNext() {
    const s = this.state.sieve;
    if (s.status !== 'active') {
      return { wordId: null, reason: s.status, round: s.round, total: s.queue.length };
    }
    const id = this.nextWordId();
    if (id == null) {
      this.finishRound();
      this.saveNow();
      return { wordId: null, reason: this.state.sieve.status, round: this.state.sieve.round, total: this.state.sieve.queue.length };
    }
    const rs = this.roundStats();
    return {
      wordId: id,
      reason: 'sieve',
      round: s.round,
      index: rs.done,
      total: rs.total,
      known: rs.known,
      unknown: rs.unknown,
    };
  }

  decide(wordId, known, { revealed = false } = {}) {
    const id = Number(wordId);
    if (!this.byId.has(id)) throw Object.assign(new Error('单词不存在'), { status: 404 });
    const s = this.state.sieve;
    if (s.status !== 'active') {
      const existing = this.decisionFor(id);
      if (existing) return this.decisionResponse(id, existing);
      throw Object.assign(new Error('当前轮已经结束'), { status: 409 });
    }
    const existing = this.decisionFor(id);
    if (existing) return this.decisionResponse(id, existing);

    const expected = this.nextWordId();
    if (expected !== id) {
      throw Object.assign(new Error('这个词不在当前待筛位置'), {
        status: 409,
        expectedWordId: expected,
      });
    }

    const now = Date.now();
    const prevMeta = this.state.words[String(id)] ? { ...this.state.words[String(id)] } : null;
    const prevTotals = { ...this.state.totals };
    const undo = {
      wordId: id,
      decisionAt: now,
      prevMeta,
      prevIndex: s.index,
      prevStatus: s.status,
      prevRoundFinishedAt: s.roundFinishedAt,
      prevFinishedAt: s.finishedAt,
      prevCyclesCompleted: this.state.totals.cyclesCompleted,
      prevHistoryLength: this.state.history.length,
      prevTotals,
    };
    const decision = { known: Boolean(known), at: now, revealed: Boolean(revealed), migrated: false };
    s.decisions[String(id)] = decision;
    s.undo = undo;
    s.index = Math.min(s.queue.length, Math.max(s.index + 1, s.queue.indexOf(id) + 1));

    const meta = this.wordMeta(id);
    meta.knownCount += decision.known ? 1 : 0;
    meta.unknownCount += decision.known ? 0 : 1;
    meta.lastDecision = decision.known ? 'known' : 'unknown';
    meta.lastRound = s.round;
    meta.lastAt = now;
    meta.firstSeenAt = meta.firstSeenAt || now;
    this.state.words[String(id)] = meta;

    this.state.totals.decisions++;
    if (decision.known) this.state.totals.known++;
    else this.state.totals.unknown++;
    if (revealed) this.state.totals.reveals++;
    this.state.recent.unshift({
      wordId: id,
      known: decision.known,
      at: now,
      round: s.round,
      revealed: Boolean(revealed),
      migrated: false,
    });
    this.state.recent = this.state.recent.slice(0, 100);

    const rs = this.roundStats();
    let roundComplete = false;
    if (rs.done >= rs.total) {
      this.finishRound();
      roundComplete = true;
    }
    this.state.updatedAt = now;
    this.saveNow();
    return this.decisionResponse(id, decision, { roundComplete });
  }

  decisionResponse(id, decision, extra = {}) {
    const meta = this.wordMeta(id);
    return {
      decision,
      wordMeta: meta,
      roundComplete: Boolean(extra.roundComplete || this.state.sieve.status !== 'active'),
      status: this.state.sieve.status,
      stats: this.stats(),
      next: this.getNext(),
    };
  }

  finishRound() {
    const s = this.state.sieve;
    if (['round-complete', 'finished'].includes(s.status)) return;
    const rs = this.roundStats();
    const now = Date.now();
    const entry = {
      cycle: s.cycle,
      round: s.round,
      total: rs.total,
      known: rs.known,
      unknown: rs.unknown,
      startedAt: s.roundStartedAt || now,
      finishedAt: now,
      durationMs: Math.max(0, now - (s.roundStartedAt || now)),
      status: 'complete',
    };
    if (!this.state.history.some((h) => h.cycle === entry.cycle && h.round === entry.round)) {
      this.state.history.push(entry);
    }
    s.roundFinishedAt = now;
    if (rs.unknown === 0) {
      s.status = 'finished';
      s.finishedAt = now;
      this.state.totals.cyclesCompleted++;
    } else {
      s.status = 'round-complete';
    }
    this.state.updatedAt = now;
  }

  startNextRound() {
    const s = this.state.sieve;
    if (s.status === 'finished') {
      return { stats: this.stats(), next: this.getNext(), progress: this.publicState() };
    }
    if (s.status !== 'round-complete') {
      throw Object.assign(new Error('请先完成当前轮'), { status: 409 });
    }
    const ids = this.currentUnknownIds();
    if (!ids.length) {
      this.finishRound();
      this.saveNow();
      return { stats: this.stats(), next: this.getNext(), progress: this.publicState() };
    }
    const now = Date.now();
    s.round++;
    s.status = 'active';
    s.queue = this.state.settings.shuffleRounds ? this.shuffle(ids) : ids;
    s.index = 0;
    s.decisions = {};
    s.roundStartedAt = now;
    s.roundFinishedAt = null;
    s.undo = null;
    this.state.updatedAt = now;
    this.saveNow();
    return { stats: this.stats(), next: this.getNext(), progress: this.publicState() };
  }

  restartCycle() {
    const now = Date.now();
    const s = this.state.sieve;
    s.cycle++;
    s.status = 'active';
    s.round = 1;
    s.queue = [...ALL_IDS];
    s.index = 0;
    s.decisions = {};
    s.cycleStartedAt = now;
    s.roundStartedAt = now;
    s.roundFinishedAt = null;
    s.finishedAt = null;
    s.undo = null;
    this.state.totals.cyclesStarted++;
    this.state.updatedAt = now;
    this.saveNow();
    return { stats: this.stats(), next: this.getNext(), progress: this.publicState() };
  }

  shuffle(items) {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  undoLast() {
    const s = this.state.sieve;
    const undo = s.undo;
    if (!undo) throw Object.assign(new Error('没有可以撤销的判断'), { status: 409 });
    delete s.decisions[String(undo.wordId)];
    if (undo.prevMeta) this.state.words[String(undo.wordId)] = undo.prevMeta;
    else delete this.state.words[String(undo.wordId)];
    this.state.history = this.state.history.slice(0, undo.prevHistoryLength);
    this.state.totals = undo.prevTotals;
    this.state.totals.cyclesCompleted = undo.prevCyclesCompleted;
    s.index = undo.prevIndex;
    s.status = undo.prevStatus;
    s.roundFinishedAt = undo.prevRoundFinishedAt;
    s.finishedAt = undo.prevFinishedAt;
    s.undo = null;
    const idx = this.state.recent.findIndex((r) => r.wordId === undo.wordId && r.at === undo.decisionAt);
    if (idx >= 0) this.state.recent.splice(idx, 1);
    this.state.updatedAt = Date.now();
    this.saveNow();
    return {
      undoneWordId: undo.wordId,
      stats: this.stats(),
      next: this.getNext(),
      progress: this.publicState(),
    };
  }

  setFavorite(wordId, favorite) {
    const id = Number(wordId);
    if (!this.byId.has(id)) throw Object.assign(new Error('单词不存在'), { status: 404 });
    const meta = this.wordMeta(id);
    meta.favorite = Boolean(favorite);
    this.state.words[String(id)] = meta;
    this.state.updatedAt = Date.now();
    this.saveNow();
    return meta;
  }

  setSettings(patch = {}) {
    const s = { ...this.state.settings };
    if (patch.autoSpeak != null) s.autoSpeak = Boolean(patch.autoSpeak);
    if (patch.revealByDefault != null) s.revealByDefault = Boolean(patch.revealByDefault);
    if (patch.shuffleRounds != null) s.shuffleRounds = Boolean(patch.shuffleRounds);
    this.state.settings = s;
    this.state.updatedAt = Date.now();
    this.saveNow();
    return s;
  }

  reset(scope = 'progress', wordId = null) {
    if (scope === 'word') {
      const id = Number(wordId);
      if (this.byId.has(id)) {
        const favorite = this.wordMeta(id).favorite;
        delete this.state.words[String(id)];
        if (favorite) this.state.words[String(id)] = { ...baseWordMeta(), favorite };
        delete this.state.sieve.decisions[String(id)];
        const pos = this.state.sieve.queue.indexOf(id);
        if (pos >= 0 && pos < this.state.sieve.index) this.state.sieve.index = pos;
      }
    } else {
      const settings = { ...this.state.settings };
      const favorites = new Set(
        Object.entries(this.state.words)
          .filter(([, meta]) => meta?.favorite)
          .map(([id]) => id),
      );
      this.state = defaultState();
      if (scope === 'progress') {
        this.state.settings = settings;
        for (const id of favorites) this.state.words[id] = { ...baseWordMeta(), favorite: true };
      }
    }
    this.state.updatedAt = Date.now();
    this.saveNow();
    return { stats: this.stats(), next: this.getNext(), progress: this.publicState() };
  }

  stats() {
    const s = this.state.sieve;
    const rs = this.roundStats();
    const unknownIds = this.currentUnknownIds();
    const currentHistory = this.state.history
      .filter((h) => h.cycle === s.cycle)
      .sort((a, b) => a.round - b.round);
    const rounds = [...currentHistory];
    if (s.status === 'active') {
      rounds.push({
        cycle: s.cycle,
        round: s.round,
        total: rs.total,
        known: rs.known,
        unknown: rs.unknown,
        done: rs.done,
        startedAt: s.roundStartedAt,
        finishedAt: 0,
        durationMs: Math.max(0, Date.now() - (s.roundStartedAt || Date.now())),
        status: 'active',
      });
    }

    const queueSet = new Set(s.queue);
    const wordCounts = { unseen: 0, pending: 0, unknown: 0, known: 0 };
    for (const w of this.words) {
      const id = w.id;
      const d = s.decisions[String(id)];
      const meta = this.state.words[String(id)];
      if (d) {
        if (d.known) wordCounts.known++;
        else wordCounts.unknown++;
      } else if (s.status === 'active' && queueSet.has(id)) {
        wordCounts.pending++;
      } else if (meta?.lastDecision === 'known') {
        wordCounts.known++;
      } else if (meta?.lastDecision === 'unknown') {
        wordCounts.unknown++;
      } else {
        wordCounts.unseen++;
      }
    }

    const lastRound = currentHistory.length ? currentHistory[currentHistory.length - 1] : null;
    const favorites = Object.values(this.state.words).filter((m) => m?.favorite).length;
    const knownRate = this.state.totals.decisions
      ? Math.round((this.state.totals.known / this.state.totals.decisions) * 100)
      : 0;

    return {
      status: s.status,
      cycle: s.cycle,
      round: s.round,
      roundTotal: rs.total,
      roundDone: rs.done,
      roundRemaining: Math.max(0, rs.total - rs.done),
      roundKnown: rs.known,
      roundUnknown: rs.unknown,
      roundPercent: rs.total ? Math.round((rs.done / rs.total) * 100) : 0,
      unknownCount: unknownIds.length,
      unknownIds,
      pendingCount: s.status === 'active' ? Math.max(0, rs.total - rs.done) : 0,
      knownCount: rs.known,
      total: this.words.length,
      wordCounts,
      favorites,
      totals: { ...this.state.totals },
      knownRate,
      history: this.state.history,
      cycleHistory: currentHistory,
      rounds,
      lastRound,
      cycleStartedAt: s.cycleStartedAt,
      roundStartedAt: s.roundStartedAt,
      roundFinishedAt: s.roundFinishedAt,
      finishedAt: s.finishedAt,
      nextWordId: this.peekNextWordId(),
      canUndo: Boolean(this.state.sieve.undo),
      undoWordId: this.state.sieve.undo?.wordId || null,
      updatedAt: this.state.updatedAt,
    };
  }

  publicState() {
    return {
      version: this.state.version,
      createdAt: this.state.createdAt,
      updatedAt: this.state.updatedAt,
      settings: this.state.settings,
      sieve: this.state.sieve,
      words: this.state.words,
      history: this.state.history,
      totals: this.state.totals,
      recent: this.state.recent,
    };
  }

  bootstrap() {
    return {
      words: this.words,
      progress: this.publicState(),
      stats: this.stats(),
      next: this.getNext(),
      serverTime: Date.now(),
      timezone: TZ,
      version: APP_VERSION,
    };
  }

  exportData() {
    return {
      app: 'AWL 570',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      state: this.publicState(),
    };
  }
}
