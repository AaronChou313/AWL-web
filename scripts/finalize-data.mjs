#!/usr/bin/env node
/**
 * Normalize the dictionary extract into the final app dataset.
 * Safe to run repeatedly.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WORDS = path.join(ROOT, 'data', 'words.json');
const SEED = path.join(ROOT, 'data', 'seed.json');

const words = JSON.parse(fs.readFileSync(WORDS, 'utf8'));
const seed = JSON.parse(fs.readFileSync(SEED, 'utf8'));
const seedByWord = new Map(seed.map((s) => [s.word, s]));

const POS_MAP = {
  n: '名词', v: '动词', adj: '形容词', adv: '副词', prep: '介词',
  conj: '连词', pron: '代词', num: '数词', det: '限定词', aux: '助动词',
  phr: '短语',
};

const ZH_OVERRIDES = {
  overall: '总体的；总体上',
  overseas: '海外的；在海外',
  feature: '特征；以…为特色',
  pose: '造成（问题）；姿势',
};

const DEFINITION_OVERRIDES = {
  reluctance: 'A feeling of not wanting to do something; unwillingness.',
  nonetheless: 'In spite of that; however.',
  dispose: 'To get rid of something; to arrange or settle a matter.',
  maximise: 'To make something as large or as great as possible.',
  minimise: 'To make something as small or as unimportant as possible.',
  sum: 'The total amount when numbers are added together; an amount of money.',
  sole: 'Only; single. Also, the bottom part of a foot or shoe.',
  channel: 'A way of communicating or passing something; a television station.',
  clause: 'A part of a sentence with a subject and verb; a section of a legal document.',
  occur: 'To happen; (occur to someone) to come into someone’s mind.',
  incline: 'To make someone likely to think or act in a certain way; a slope.',
  principal: 'Most important; also, the head of a school.',
  forthcoming: 'Planned or likely to happen or appear soon.',
};

function parseGloss(zh) {
  const raw = new Set();
  for (const m of zh.matchAll(/\b(n|v|adj|adv|prep|conj|pron|num|det|aux|phr)\./gi)) raw.add(m[1].toLowerCase());
  let clean = zh
    .replace(/\b(n|v|adj|adv|prep|conj|pron|num|det|aux|phr)\.\s*/gi, '')
    .replace(/^[\s/·]+|[\s/·]+$/g, '')
    .replace(/\.{3,}/g, '…')
    .replace(/\s*[；;]\s*/g, '；')
    .trim();

  // Some source glosses separate senses with a space rather than a semicolon.
  if (!/[；;]/.test(clean) && /[\u4e00-\u9fff]\s+[\u4e00-\u9fff]/.test(clean)) {
    clean = clean.split(/\s+/).filter(Boolean).join('；');
  }
  if (!/[；;]/.test(clean) && /[)）]\s*[\u4e00-\u9fff]/.test(clean)) {
    clean = clean.replace(/([)）])\s+/g, '$1；');
  }

  clean = clean
    .split(/[；;]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((x, i, a) => a.indexOf(x) === i)
    .join('；');

  return {
    zh: clean,
    pos: [...raw].map((p) => POS_MAP[p]).filter(Boolean),
    posRaw: [...raw],
  };
}

function cleanDefinition(raw, word) {
  if (DEFINITION_OVERRIDES[word]) return DEFINITION_OVERRIDES[word];
  let out = String(raw || '');
  // Dictionary definitions often append the Chinese gloss after the English text.
  out = out.split(/[\u4e00-\u9fff]/)[0];
  out = out.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  out = out.replace(/[\s;:,.!?()\[\]{}–—-]+$/g, '').trim();
  if (!out) return '';
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (!/[.!?]$/.test(out)) out += '.';
  return out;
}

function cleanForms(forms) {
  const out = [];
  for (const f of forms || []) {
    for (const part of String(f).split('或')) {
      const v = part.trim();
      if (!v) continue;
      if (out.some((x) => x.toLowerCase() === v.toLowerCase())) continue;
      out.push(v);
    }
  }
  return out.slice(0, 8);
}

function cleanCollocations(list) {
  return (list || [])
    .map((c) => ({
      phrase: String(c.phrase || '').replace(/\.{3,}/g, '…').trim(),
      zh: String(c.zh || '').replace(/\.{3,}/g, '…').replace(/\s+/g, ' ').trim(),
    }))
    .filter((c) => c.phrase && c.zh && c.phrase.length < 60);
}

for (const w of words) {
  const s = seedByWord.get(w.word);
  if (!s) throw new Error(`Word missing from seed: ${w.word}`);
  const gloss = parseGloss(s.zh);
  w.zh = ZH_OVERRIDES[w.word] || gloss.zh;
  w.pos = gloss.pos.length ? gloss.pos : w.pos || [];
  w.posRaw = gloss.posRaw.length ? gloss.posRaw : w.posRaw || [];
  w.definition = cleanDefinition(w.definition, w.word);
  w.forms = cleanForms(w.forms);
  w.collocations = cleanCollocations(w.collocations);
  w.family = (w.family || [])
    .map((f) => ({
      word: String(f.word || '').trim(),
      zh: String(f.zh || '').replace(/\.{3,}/g, '…').trim(),
      pos: String(f.pos || '').replace(/\.$/, '').trim(),
    }))
    .filter((f) => f.word && f.zh)
    .slice(0, 6);
}

const badZh = words.filter((w) => !w.zh || w.zh.startsWith('/'));
const badDef = words.filter((w) => !w.definition);
const badEx = words.filter((w) => !w.example || !w.exampleZh);
if (badZh.length) throw new Error(`Bad zh: ${badZh.map((w) => w.word).join(', ')}`);
if (badDef.length) throw new Error(`Bad definition: ${badDef.map((w) => w.word).join(', ')}`);
if (badEx.length) throw new Error(`Bad example: ${badEx.map((w) => w.word).join(', ')}`);

fs.writeFileSync(WORDS, JSON.stringify(words, null, 2));
console.log(`[finalize] ${words.length} words normalized`);
console.log(`[finalize] zh slash left: ${words.filter((w) => w.zh.startsWith('/')).length}`);
console.log(`[finalize] definitions with CJK: ${words.filter((w) => /[\u4e00-\u9fff]/.test(w.definition)).length}`);
console.log(`[finalize] avg example length: ${Math.round(words.reduce((n, w) => n + w.example.length, 0) / words.length)}`);
