/**
 * Offline rule-based understanding of spoken entries such as
 * "maine 200 ka petrol dalwaya", "2000 ki machli khai", "salary 1 lakh mili",
 * "do hazar ka sauda", "میں نے پانچ سو کی دوائی لی".
 * Pure (no imports) so it can be unit-tested with plain Node.
 */

export type VoiceCategory = { key: string; type: 'expense' | 'income'; keywords: string[] };

export type VoiceResult = {
  amount: number | null;
  type: 'expense' | 'income';
  categoryKey: string | null;
  note: string;
  /** true when amount and category were both found by rules */
  confident: boolean;
};

const DIGIT_MAP: Record<string, string> = {};
'۰۱۲۳۴۵۶۷۸۹'.split('').forEach((d, i) => (DIGIT_MAP[d] = String(i)));
'٠١٢٣٤٥٦٧٨٩'.split('').forEach((d, i) => (DIGIT_MAP[d] = String(i)));
'०१२३४५६७८९'.split('').forEach((d, i) => (DIGIT_MAP[d] = String(i)));

const UNITS: Record<string, number> = {
  ek: 1, aik: 1, one: 1, 'ایک': 1,
  do: 2, two: 2, 'دو': 2,
  teen: 3, tin: 3, three: 3, 'تین': 3,
  char: 4, chaar: 4, four: 4, 'چار': 4,
  panch: 5, paanch: 5, panj: 5, five: 5, 'پانچ': 5,
  chhe: 6, chay: 6, che: 6, chhay: 6, six: 6, 'چھ': 6, 'چھے': 6,
  saat: 7, seven: 7, 'سات': 7,
  aath: 8, ath: 8, eight: 8, 'آٹھ': 8,
  nau: 9, nine: 9, 'نو': 9,
  das: 10, dus: 10, ten: 10, 'دس': 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnees: 19,
  bees: 20, twenty: 20, 'بیس': 20,
  pachees: 25, 'پچیس': 25,
  tees: 30, thirty: 30, 'تیس': 30,
  chalees: 40, forty: 40, 'چالیس': 40,
  pachas: 50, pachaas: 50, fifty: 50, 'پچاس': 50,
  sattar: 70, seventy: 70, 'ستر': 70,
  assi: 80, eighty: 80, 'اسی': 80,
  nabbe: 90, ninety: 90,
  dedh: 1.5, dhai: 2.5, dhaai: 2.5, 'ڈیڑھ': 1.5, 'ڈھائی': 2.5,
};

const HUNDRED = new Set(['sau', 'so', 'hundred', 'سو']);
const BIG: Record<string, number> = {
  hazar: 1e3, hazaar: 1e3, hajar: 1e3, thousand: 1e3, k: 1e3, 'ہزار': 1e3,
  lakh: 1e5, lac: 1e5, lakhs: 1e5, 'لاکھ': 1e5,
  crore: 1e7, karor: 1e7, 'کروڑ': 1e7,
  million: 1e6,
};

const INCOME_WORDS = [
  'salary', 'tankhwah', 'tankhah', 'income', 'mila', 'mile', 'mili', 'received', 'receive', 'aaya', 'aaye', 'aayi', 'aai', 'aye',
  'credit', 'credited', 'bonus', 'profit', 'munafa', 'kamaya', 'kamai', 'earned', 'wapis mile', 'got',
  'تنخواہ', 'ملے', 'ملا', 'ملی', 'آئے', 'آیا', 'کمائی',
];

export function normalizeText(text: string): string {
  return text
    .replace(/[۰-۹٠-٩०-९]/g, (d) => DIGIT_MAP[d] ?? d)
    .toLowerCase()
    .replace(/[،,](?=\d{3}\b)/g, '') // 1,000 -> 1000
    .replace(/[^\p{L}\p{N}\s.]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(t: string): string[] {
  return t.split(' ').filter(Boolean);
}

export type AmountSpan = { start: number; end: number; value: number };

/** Finds every spoken/written amount in a token list (end is exclusive). */
function findAmounts(tokens: string[]): AmountSpan[] {
  const out: AmountSpan[] = [];
  let i = 0;
  while (i < tokens.length) {
    const m = tokens[i].match(/^(\d+(?:\.\d+)?)(k|l)?$/);
    if (m) {
      let v = parseFloat(m[1]);
      if (m[2] === 'k') v *= 1e3;
      if (m[2] === 'l') v *= 1e5;
      let end = i + 1;
      const next = tokens[i + 1];
      if (next && HUNDRED.has(next)) {
        v *= 100;
        end++;
      } else if (next && BIG[next]) {
        v *= BIG[next];
        end++;
      }
      if (v > 0) {
        out.push({ start: i, end, value: v });
        i = end;
        continue;
      }
    }
    const r = readNumberWords(tokens, i);
    if (r) {
      out.push({ start: i, end: r.end, value: r.value });
      i = r.end;
      continue;
    }
    i++;
  }
  return out;
}

/** Finds the first spoken/written amount. */
export function extractAmount(text: string): number | null {
  const spans = findAmounts(tokenize(normalizeText(text)));
  return spans.length ? spans[0].value : null;
}

const AMOUNT_FOLLOWERS = new Set(['rupay', 'rupaye', 'rupees', 'rupee', 'rs', 'ka', 'ki', 'ke', 'روپے', 'روپیہ', 'کا', 'کی', 'کے']);

function isUnit(tok: string): boolean {
  return Object.prototype.hasOwnProperty.call(UNITS, tok);
}

/**
 * Reads a run of number words starting at `start`. A run is accepted only if it uses a
 * multiplier (sau/hazar/lakh) or is followed by a currency/possessive word, so
 * "ek burger" or "mujhe do" are not mistaken for amounts.
 */
function readNumberWords(tokens: string[], start: number): { value: number; end: number } | null {
  const first = tokens[start];
  if (!isUnit(first) && !HUNDRED.has(first) && !BIG[first]) return null;
  if (first === 'so' || first === 'k') return null;
  let total = 0;
  let current = 0;
  let usedMultiplier = false;
  let i = start;
  for (; i < tokens.length; i++) {
    const tok = tokens[i];
    if (isUnit(tok)) current += UNITS[tok];
    else if (HUNDRED.has(tok)) {
      current = (current || 1) * 100;
      usedMultiplier = true;
    } else if (BIG[tok] && tok !== 'k') {
      total += (current || 1) * BIG[tok];
      current = 0;
      usedMultiplier = true;
    } else break;
  }
  const v = total + current;
  if (v <= 0) return null;
  const next = tokens[i];
  if (usedMultiplier || (next && AMOUNT_FOLLOWERS.has(next))) return { value: v, end: i };
  return null;
}

function hasWord(text: string, kw: string): boolean {
  const k = kw.toLowerCase();
  if (/[؀-ۿ]/.test(k)) return text.includes(k);
  const re = new RegExp(`(^|\\s)${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`);
  return re.test(text);
}

export function detectType(text: string): 'expense' | 'income' {
  const t = normalizeText(text);
  return INCOME_WORDS.some((w) => hasWord(t, w)) ? 'income' : 'expense';
}

export function matchCategory(text: string, categories: VoiceCategory[], type?: 'expense' | 'income'): string | null {
  const t = normalizeText(text);
  let best: { key: string; score: number } | null = null;
  for (const c of categories) {
    for (const kw of c.keywords) {
      if (!kw || !hasWord(t, kw)) continue;
      const score = kw.length + (type && c.type === type ? 100 : 0);
      if (!best || score > best.score) best = { key: c.key, score };
    }
  }
  return best ? best.key : null;
}

export function parseVoice(text: string, categories: VoiceCategory[]): VoiceResult {
  const amount = extractAmount(text);
  let type = detectType(text);
  let categoryKey = matchCategory(text, categories, type);
  // A strong category match overrides an ambiguous income word ("petrol ke paise mile" is still rare;
  // "salary mili" stays income because salary is an income category).
  if (categoryKey) {
    const cat = categories.find((c) => c.key === categoryKey);
    if (cat) type = cat.type;
  }
  return {
    amount,
    type,
    categoryKey,
    note: text.trim(),
    confident: amount !== null && categoryKey !== null,
  };
}

const SEPARATORS = new Set(['aur', 'phir', 'or', 'and', 'then', 'also', 'aurr', 'اور', 'پھر']);
const PUNCT_SPLIT = /(?<!\d)[,،.۔;!?\n]+|[,،.۔;!?\n]+(?!\d)/;

/**
 * Splits one long spoken sentence into one segment per amount, so
 * "1800 ki machli khai aur 200 ka petrol dalwaya, beta doctor ko dikhaya 1700 lage"
 * becomes three segments. Segments without an amount are merged into the next one.
 */
export function splitSegments(text: string): string[] {
  const chunks: string[][] = [];
  for (const part of text.split(PUNCT_SPLIT)) {
    const tokens = tokenize(normalizeText(part));
    let cur: string[] = [];
    for (const tok of tokens) {
      if (SEPARATORS.has(tok)) {
        if (cur.length) chunks.push(cur);
        cur = [];
      } else cur.push(tok);
    }
    if (cur.length) chunks.push(cur);
  }

  const segments: string[] = [];
  let pending: string[] = [];
  for (const chunk of chunks) {
    pending = pending.concat(chunk);
    const spans = findAmounts(pending);
    if (!spans.length) continue;
    // several amounts without any separator: cut between them
    let from = 0;
    for (let k = 1; k < spans.length; k++) {
      const prev = spans[k - 1];
      const cur = spans[k];
      const after = pending.slice(cur.end, cur.end + 3);
      const amountFirst = after.some((w) => ['ka', 'ki', 'ke', 'کا', 'کی', 'کے'].includes(w));
      const cut = amountFirst ? cur.start : Math.max(prev.end, Math.floor((prev.end + cur.start) / 2));
      segments.push(pending.slice(from, cut).join(' '));
      from = cut;
    }
    segments.push(pending.slice(from).join(' '));
    pending = [];
  }
  if (!segments.length && pending.length) segments.push(pending.join(' '));
  return segments;
}

/** Understands a sentence that may contain several entries. Only segments with an amount are returned. */
export function parseVoiceMulti(text: string, categories: VoiceCategory[]): VoiceResult[] {
  const results = splitSegments(text).map((seg) => parseVoice(seg, categories));
  const withAmount = results.filter((r) => r.amount !== null);
  return withAmount.length ? withAmount : [parseVoice(text, categories)];
}
