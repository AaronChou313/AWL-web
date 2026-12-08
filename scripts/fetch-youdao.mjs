#!/usr/bin/env node
/**
 * Build the study dataset for AWL 570.
 *
 * Word list + concise Chinese glosses: Academic Word List (Averil Coxhead, 2000),
 * Chinese glosses adapted from nolanzhao/learn-english (CC BY 4.0).
 * IPA, English definitions, example sentences and translations are looked up from
 * Youdao Dictionary's public lookup endpoint (WordNet / Collins / Oxford entries).
 * The compact extract is cached in data/source/youdao.json so re-runs are cheap.
 *
 * Personal study project. Do not redistribute the dictionary content commercially.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SEED = path.join(ROOT, 'data', 'seed.json');
const CACHE_DIR = path.join(ROOT, 'data', 'source');
const CACHE = path.join(CACHE_DIR, 'youdao.json');
const OUT = path.join(ROOT, 'data', 'words.json');

fs.mkdirSync(CACHE_DIR, { recursive: true });
const seed = JSON.parse(fs.readFileSync(SEED, 'utf8'));
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
let cacheDirty = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decodeEntities(s = '') {
  return s
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&hellip;/g, '…')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanChinese(s = '') {
  return decodeEntities(s)
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/\s*[·•]\s*/g, '；')
    .replace(/\s+/g, ' ')
    .replace(/^[；;，,、\s]+|[；;，,、\s]+$/g, '')
    .trim();
}

const POS_MAP = {
  n: '名词',
  v: '动词',
  adj: '形容词',
  adv: '副词',
  prep: '介词',
  conj: '连词',
  pron: '代词',
  num: '数词',
  det: '限定词',
  aux: '助动词',
  phr: '短语',
};

function parseGloss(zh) {
  const raw = new Set();
  for (const m of zh.matchAll(/\b(n|v|adj|adv|prep|conj|pron|num|det|aux|phr)\./gi)) {
    raw.add(m[1].toLowerCase());
  }
  let clean = zh
    .replace(/\b(n|v|adj|adv|prep|conj|pron|num|det|aux|phr)\.\s*/gi, '')
    .replace(/\s*[；;]\s*(?=[；;])/g, '；')
    .replace(/^[；;，,、\s]+|[；;，,、\s]+$/g, '')
    .trim();
  const senses = clean
    .split(/[；;]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((x, i, a) => a.indexOf(x) === i);
  return {
    zh: senses.join('；'),
    posRaw: [...raw],
    pos: [...raw].map((p) => POS_MAP[p]).filter(Boolean),
  };
}

function cleanDefinition(s = '') {
  let out = decodeEntities(s);
  out = out.replace(/[\u4e00-\u9fff][\u4e00-\u9fff\s，。；：、（）()【】·…—]*$/u, '').trim();
  out = out.replace(/\s+/g, ' ').replace(/^[a-z]/, (m) => m.toUpperCase());
  if (out && !/[.!?]$/.test(out)) out += '.';
  return out;
}

function wordCount(s) {
  return (s.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
}

const ACADEMIC_CUES = /\b(research|study|studies|data|theory|method|analysis|university|education|evidence|policy|result|author|argument|society|social|economic|government|science|scientific|technology|environment|culture|health|law|legal|student|students|school|report|survey|model|system|process|industry|market|history|historical|literature|language|experiment|statistical|journal|article)\b/i;

function scoreExample({ en, zh, source, word, forms }) {
  if (!en || !zh) return -99;
  const wc = wordCount(en);
  if (wc < 5 || wc > 34) return -99;
  const variants = [word, ...forms].filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(^|[^A-Za-z])(${variants.join('|')})([^A-Za-z]|$)`, 'i');
  if (!re.test(en)) return -99;
  let score = 0;
  if (source === 'collins') score += 14;
  else if (source === 'oxford') score += 11;
  else if (source === 'media') score += 8;
  else score += 2;
  if (wc >= 8 && wc <= 24) score += 5;
  else if (wc >= 6 && wc <= 30) score += 2;
  if (ACADEMIC_CUES.test(en)) score += 3;
  if (/\b(I|my|me|we)\b/.test(en)) score -= 2;
  if (/["“”]/.test(en)) score -= 1;
  if (en.length > 190) score -= 3;
  if (re.test(en.slice(0, 45))) score += 1;
  return score;
}

function collectExamples(d, word, forms) {
  const candidates = [];
  // Collins: definitions come with a bilingual example sentence.
  const collinsEntries = d?.collins?.collins_entries?.[0]?.entries?.entry || [];
  for (const entry of collinsEntries) {
    for (const te of entry?.tran_entry || []) {
      for (const sent of te?.exam_sents?.sent || []) {
        const en = decodeEntities(sent.eng_sent || '');
        const zh = cleanChinese(sent.chn_sent || '');
        if (en && zh) candidates.push({ en, zh, source: 'collins' });
      }
    }
  }
  // Oxford bilingual examples.
  for (const pair of d?.blng_sents_part?.['sentence-pair'] || []) {
    const en = decodeEntities(pair.sentence || pair['sentence-eng'] || '');
    const zh = cleanChinese(pair['sentence-translation'] || '');
    if (en && zh) candidates.push({ en, zh, source: 'oxford' });
  }
  // Media snippets sometimes have a Chinese translation.
  for (const item of d?.media_sents_part?.sent || []) {
    const en = decodeEntities((item.eng || '').replace(/<br\s*\/?>/gi, ' '));
    const zh = cleanChinese((item.chn || '').replace(/<br\s*\/?>/gi, ' '));
    if (en && zh) candidates.push({ en, zh, source: 'media' });
  }
  // Last resort: authoritative English-only sentence.
  for (const item of d?.auth_sents_part?.sent || []) {
    const en = decodeEntities(item.foreign || '');
    if (en) candidates.push({ en, zh: '', source: 'auth' });
  }

  const seen = new Set();
  const scored = [];
  for (const c of candidates) {
    const key = c.en.toLowerCase().replace(/[^a-z0-9 ]/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    const score = scoreExample({ ...c, word, forms });
    if (score > 0) scored.push({ ...c, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0] || null;
  if (!best) return { example: '', exampleZh: '' };
  return { example: best.en, exampleZh: best.zh };
}

function extract(d, word, seedZh) {
  const gloss = parseGloss(seedZh);
  const ecWord = d?.ec?.word?.[0] || d?.simple?.word?.[0] || {};
  let ipa = (ecWord.ukphone || ecWord.usphone || d?.ee?.phone || '').trim();
  ipa = ipa.replace(/^\/|\/$/g, '').trim();
  const forms = [...new Set((ecWord.wfs || []).map((x) => x?.wf?.value).filter(Boolean))].slice(0, 6);

  // Learner-friendly Collins definition when available, then WordNet.
  let definition = '';
  const collinsEntries = d?.collins?.collins_entries?.[0]?.entries?.entry || [];
  for (const entry of collinsEntries) {
    for (const te of entry?.tran_entry || []) {
      const def = cleanDefinition(te?.tran || '');
      if (def && def.length > 12) {
        definition = def;
        break;
      }
    }
    if (definition) break;
  }
  if (!definition) {
    const trs = d?.ee?.word?.trs || [];
    for (const t of trs) {
      const def = cleanDefinition(t?.tr?.[0]?.l?.i || '');
      if (def && def.length > 6) {
        definition = def;
        break;
      }
    }
  }

  const { example, exampleZh } = collectExamples(d, word, forms);

  const family = [];
  for (const rel of d?.rel_word?.rels || []) {
    for (const w of rel?.rel?.words || []) {
      if (!w?.word || family.some((x) => x.word === w.word)) continue;
      const zh = cleanChinese(w.tran || '');
      if (!zh) continue;
      family.push({ word: w.word, zh, pos: (rel?.rel?.pos || '').replace(/\.$/, '') });
      if (family.length >= 6) break;
    }
    if (family.length >= 6) break;
  }

  const collocations = [];
  for (const p of d?.phrs?.phrs || []) {
    const phrase = decodeEntities(p?.phr?.headword?.l?.i || '');
    const zh = cleanChinese(p?.phr?.trs?.[0]?.tr?.l?.i || '');
    if (!phrase || !zh || phrase.split(/\s+/).length > 5) continue;
    if (!phrase.toLowerCase().includes(word.toLowerCase().slice(0, 5))) continue;
    if (collocations.some((x) => x.phrase === phrase)) continue;
    collocations.push({ phrase, zh });
    if (collocations.length >= 3) break;
  }

  // Some glosses have no POS marker; borrow from the English dictionary.
  let { pos, posRaw } = gloss;
  if (!pos.length) {
    const eePos = [...new Set((d?.ee?.word?.trs || []).map((t) => (t.pos || '').replace(/\.$/, '')))].filter(Boolean);
    pos = eePos.map((p) => POS_MAP[p] || p);
    posRaw = eePos;
  }

  return {
    word,
    ipa: ipa ? `/${ipa}/` : '',
    pos,
    posRaw,
    zh: gloss.zh || cleanChinese(seedZh),
    definition,
    example,
    exampleZh,
    forms,
    family,
    collocations,
    source: 'youdao',
  };
}

async function fetchOne(word) {
  const url = `https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
          accept: 'application/json,text/plain,*/*',
          referer: 'https://dict.youdao.com/',
        },
        signal: AbortSignal.timeout(20000),
      });
      const text = await res.text();
      if (!res.ok || !text.trim().startsWith('{')) throw new Error(`HTTP ${res.status}: ${text.slice(0, 80)}`);
      const json = JSON.parse(text);
      if (!json || (!json.ec && !json.ee && !json.blng_sents_part && !json.simple)) {
        throw new Error('empty dictionary payload');
      }
      return json;
    } catch (err) {
      if (attempt === 3) throw err;
      await sleep(500 * attempt + Math.random() * 400);
    }
  }
}

let done = 0;
const missing = seed.filter((s) => !cache[s.word]);
console.log(`[fetch] ${seed.length} words, ${missing.length} to fetch`);

const queue = [...missing];
const workers = Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const item = queue.shift();
    try {
      const data = await fetchOne(item.word);
      cache[item.word] = extract(data, item.word, item.zh);
      cacheDirty = true;
      done++;
      if (done % 10 === 0) {
        fs.writeFileSync(CACHE, JSON.stringify(cache, null, 2));
        console.log(`[fetch] ${done}/${missing.length}`);
      }
    } catch (err) {
      console.error(`[fetch] FAILED ${item.word}: ${err.message}`);
    }
    await sleep(180 + Math.random() * 180);
  }
});
await Promise.all(workers);

fs.writeFileSync(CACHE, JSON.stringify(cache, null, 2));

// Merge with the canonical word list and write the compact app dataset.
const words = [];
const missingWords = [];
for (const s of seed) {
  const extra = cache[s.word];
  if (!extra) {
    missingWords.push(s.word);
    words.push({
      id: words.length + 1,
      word: s.word,
      sublist: s.sublist,
      ...parseGloss(s.zh),
      ipa: '',
      definition: '',
      example: '',
      exampleZh: '',
      forms: [],
      family: [],
      collocations: [],
    });
    continue;
  }
  words.push({
    id: words.length + 1,
    word: s.word,
    sublist: s.sublist,
    ...extra,
  });
}

fs.writeFileSync(OUT, JSON.stringify(words, null, 2));
const noExample = words.filter((w) => !w.example);
const noZhExample = words.filter((w) => w.example && !w.exampleZh);
const noDef = words.filter((w) => !w.definition);
const noIpa = words.filter((w) => !w.ipa);
console.log(`[build] wrote ${words.length} words -> ${OUT}`);
console.log(`[build] missing lookup: ${missingWords.length}${missingWords.length ? ' -> ' + missingWords.join(', ') : ''}`);
console.log(`[build] no example: ${noExample.length}; example without translation: ${noZhExample.length}; no definition: ${noDef.length}; no IPA: ${noIpa.length}`);
if (noZhExample.length) console.log(`[build] untranslated examples: ${noZhExample.map((w) => w.word).join(', ')}`);
if (noDef.length) console.log(`[build] no definition: ${noDef.map((w) => w.word).join(', ')}`);
if (noIpa.length) console.log(`[build] no IPA: ${noIpa.map((w) => w.word).join(', ')}`);
