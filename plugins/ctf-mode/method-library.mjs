import {readFileSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const DEFAULT_INDEX_PATH = fileURLToPath(new URL('../../method-library/method-index.json', import.meta.url));
const STOP = new Set([
  'the','and','for','with','from','that','this','into','when','then','use','used','using','are','was','were','not','can','may','will','should',
  'skill','skills','references','reference','md','of','to','in','on','a','an','is','be','by','or','as','at','it','if','after','before','about','file','files','方法','使用','用于',
]);

const caches = new Map();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 2-char pure-alphanumeric ASCII tokens (like gc, id, ue, df, ac, tf, vm, db)
// frequently appear inside unrelated English words; require non-alphanumeric
// boundaries for them while preserving calibrated scoring on longer terms.
function makeTermMatcher(term) {
  if (/^[a-z0-9]{2}$/.test(term)) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(term)}(?=$|[^a-z0-9])`);
    return text => re.test(text);
  }
  return text => text.includes(term);
}

function loadIndex(indexPath = DEFAULT_INDEX_PATH) {
  const stat = statSync(indexPath);
  const prev = caches.get(indexPath);
  if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size) {
    return prev;
  }
  const buf = readFileSync(indexPath);
  const catalogHash = createHash('sha256').update(buf).digest('hex');
  const raw = JSON.parse(buf.toString('utf8'));
  let totalTextLen = 0;
  const entries = raw.methods.map(entry => {
    const lowerText = entry.text.toLowerCase();
    totalTextLen += lowerText.length;
    return {
      ...entry,
      _title: entry.title.toLowerCase(),
      _tags: entry.tags.join(' ').toLowerCase(),
      _summary: (entry.summary || '').toLowerCase(),
      _text: lowerText,
      _textLen: lowerText.length,
      _headings: [...entry.text.matchAll(/^#{1,6}\s+(.+)$/gm)].slice(0, 24).map(match => match[1].trim()),
    };
  });
  const avgTextLen = entries.length ? totalTextLen / entries.length : 1;
  const next = {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    catalogHash,
    entries,
    avgTextLen,
  };
  caches.set(indexPath, next);
  return next;
}

export function currentCatalogHash(indexPath = DEFAULT_INDEX_PATH) {
  return loadIndex(indexPath).catalogHash;
}

export function tokenize(value) {
  const out = [];
  const seen = new Set();
  const add = token => {
    const tokenValue = String(token).toLowerCase();
    if (!tokenValue || STOP.has(tokenValue) || seen.has(tokenValue)) return;
    seen.add(tokenValue);
    out.push(tokenValue);
  };
  for (const match of String(value || '').toLowerCase().matchAll(/[a-z0-9][a-z0-9_.+#/-]{1,}|[\u4e00-\u9fff]+/g)) {
    const token = match[0];
    if (/^[\u4e00-\u9fff]+$/.test(token)) {
      if (token.length <= 4) add(token);
      for (let i = 0; i < token.length - 1; i++) add(token.slice(i, i + 2));
    } else {
      add(token);
      for (const part of token.split(/[\/_-]+/)) {
        if (part.length >= 2) add(part);
      }
    }
  }
  return out;
}

export function searchMethods({observations = '', tags = [], skills = [], limit = 8, indexPath = DEFAULT_INDEX_PATH} = {}) {
  if (typeof observations !== 'string' || !observations.trim()) throw Error('method_lookup requires non-empty observations');
  if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string')) throw Error('method_lookup tags must be strings');
  if (!Array.isArray(skills) || skills.some(skill => typeof skill !== 'string')) throw Error('method_lookup skills must be strings');
  const requested = Math.max(1, Math.min(12, Number.isInteger(limit) ? limit : 8));
  const loaded = loadIndex(indexPath);
  const terms = tokenize(observations + ' ' + tags.join(' '));
  const matchers = new Map(terms.map(term => [term, makeTermMatcher(term)]));
  const entries = loaded.entries.filter(entry => skills.length === 0 || skills.includes(entry.skill));
  const documentFrequency = new Map();
  for (const term of terms) {
    const matchTerm = matchers.get(term);
    let count = 0;
    for (const entry of entries) {
      if (matchTerm(entry._title) || matchTerm(entry._tags) || matchTerm(entry._summary) || matchTerm(entry._text)) count++;
    }
    documentFrequency.set(term, count);
  }
  const matches = [];
  for (const entry of entries) {
    let score = 0;
    const why = [];
    for (const term of terms) {
      const df = documentFrequency.get(term) || 0;
      if (df === 0) continue;
      const matchTerm = matchers.get(term);
      const idf = Math.log(1 + (entries.length - df + 0.5) / (df + 0.5));
      const inTitle = matchTerm(entry._title);
      const inTags = matchTerm(entry._tags);
      const inSummary = matchTerm(entry._summary);
      const inText = matchTerm(entry._text);
      if (inTitle) score += 8 * idf;
      if (inTags) score += 4 * idf;
      if (inSummary) score += 2 * idf;
      if (inText) score += 0.8 * idf;
      if (inTitle || inTags || inSummary) why.push(term);
    }
    if (score <= 0) continue;
    matches.push({
      id: entry.id,
      title: entry.title,
      skill: entry.skill,
      reference: entry.reference,
      tags: entry.tags.slice(0, 10),
      summary: entry.summary,
      headings: entry._headings,
      why_matched: [...new Set(why)].slice(0, 10),
      injectable: entry.injectable !== false,
      score: Math.round(score * 10) / 10,
    });
  }
  matches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return {
    query: observations,
    tagHints: tags,
    skillHints: skills,
    matches: matches.slice(0, requested),
    catalog_hash: loaded.catalogHash,
    note: 'Pass only injectable references (references/*.md) in the Solver skill_plan; every planned reference must come from the latest injectable lookup result (or merged multi-domain receipt via merge_prior=true). Root-level method files are retained for discovery but cannot be injected. This tool does not read the private WP case ledger, start workers, or grant permissions.',
  };
}
