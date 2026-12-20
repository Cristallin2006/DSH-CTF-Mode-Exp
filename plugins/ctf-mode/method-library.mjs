import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const INDEX_PATH = fileURLToPath(new URL('../../method-library/method-index.json', import.meta.url));
const CATALOG_HASH = createHash('sha256').update(readFileSync(INDEX_PATH)).digest('hex');
const STOP = new Set([
  'the','and','for','with','from','that','this','into','when','then','use','used','using','are','was','were','not','can','may','will','should',
  'skill','skills','references','reference','md','of','to','in','on','a','an','is','be','by','or','as','at','it','if','after','before','about','file','files','方法','使用','用于',
]);
let cached = null;

function index() {
  if (!cached) {
    const raw = JSON.parse(readFileSync(INDEX_PATH, 'utf8'));
    cached = raw.methods.map(entry => ({
      ...entry,
      _title: entry.title.toLowerCase(),
      _tags: entry.tags.join(' ').toLowerCase(),
      _summary: (entry.summary || '').toLowerCase(),
      _text: entry.text.toLowerCase(),
      _headings: [...entry.text.matchAll(/^#{1,6}\s+(.+)$/gm)].slice(0, 24).map(match => match[1].trim()),
    }));
  }
  return cached;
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

export function searchMethods({observations = '', tags = [], skills = [], limit = 8} = {}) {
  if (typeof observations !== 'string' || !observations.trim()) throw Error('method_lookup requires non-empty observations');
  if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string')) throw Error('method_lookup tags must be strings');
  if (!Array.isArray(skills) || skills.some(skill => typeof skill !== 'string')) throw Error('method_lookup skills must be strings');
  const requested = Math.max(1, Math.min(12, Number.isInteger(limit) ? limit : 8));
  const terms = tokenize(observations + ' ' + tags.join(' '));
  const entries = index().filter(entry => skills.length === 0 || skills.includes(entry.skill));
  const documentFrequency = new Map();
  for (const term of terms) {
    let count = 0;
    for (const entry of entries) {
      if (entry._title.includes(term) || entry._tags.includes(term) || entry._summary.includes(term) || entry._text.includes(term)) count++;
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
      const idf = Math.log(1 + (entries.length - df + 0.5) / (df + 0.5));
      const inTitle = entry._title.includes(term);
      const inTags = entry._tags.includes(term);
      const inSummary = entry._summary.includes(term);
      const inText = entry._text.includes(term);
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
    catalog_hash: CATALOG_HASH,
    note: 'Pass only injectable references (references/*.md) in the Solver skill_plan; every planned reference must come from the latest injectable lookup result. Root-level method files are retained for discovery but cannot be injected. This tool does not read the private WP case ledger, start workers, or grant permissions.',
  };
}
