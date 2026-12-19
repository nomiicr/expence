/**
 * Generic bank / wallet SMS parser. No bank-specific templates: it looks for an amount
 * next to a currency marker, debit/credit verbs, an optional "available balance" and a
 * counterparty. Pure (no imports) so it can be unit-tested with plain Node.
 */

export type SmsMessage = { id: string; address: string; body: string; date: number };

export type SmsKind = 'card' | 'atm' | 'transfer' | 'bill' | 'remittance' | 'other';

export type ParsedSms = {
  amount: number;
  type: 'income' | 'expense';
  balance: number | null;
  counterparty: string | null;
  isRemittance: boolean;
  kind: SmsKind;
};

const CUR = String.raw`(?:rs\.?|pkr\.?|inr|usd|aed|sar|gbp|eur|₹|\$)`;
const NUM = String.raw`([0-9][0-9,]*(?:\.[0-9]{1,2})?)`;
const AMOUNT_BEFORE = new RegExp(String.raw`${CUR}\s*[:.]?\s*${NUM}`, 'gi');
const AMOUNT_AFTER = new RegExp(String.raw`(?<![\w.])${NUM}\s*(?:rs|pkr|inr)\b`, 'gi');

const BALANCE_HINT = /(avl\.?|avail(?:able)?|available|current|closing|remaining|new|a\/c|acct?)?\s*(bal\.?|balance|limit)\s*(?:is|of|:|-|=)?\s*$/i;

const STRONG_CREDIT = /\b(credited|received|deposited|deposit|refund(?:ed)?|reversed|reversal|cash ?back|remittance|inward|added to your)\b/gi;
const STRONG_DEBIT = /\b(debited|withdrawn|withdrawal|deducted|spent|purchase[d]?|paid|payment of|sent|charged|transferred to|transfer to|debit)\b/gi;
const WEAK_CREDIT = /\b(cr|credit)\b/gi;
const WEAK_DEBIT = /\b(dr|pos|bill)\b/gi;

const SKIP = /\b(otp|one[- ]time password|verification code|passcode|login code|security code)\b/i;
const PAST_TXN = /\b(debited|credited|deducted|received|withdrawn|has been (?:debited|credited|transferred)|spent)\b/i;
const PROMO = /\b(offer|win|discount|apply now|pre-?approved|eligible|congratulations|get up to|upto \d+% off|cashback offer)\b/i;

const REMITTANCE = /\b(remittance|remit|western union|moneygram|ria money|roshan digital|rda|home remittance|inward|foreign|swift|wise|remitly|xoom|worldremit|transfergo|taptap|sadapay remit)\b/i;

function normalize(body: string): string {
  return body
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim();
}

type Found = { value: number; index: number; end: number };

function findAmounts(text: string): Found[] {
  const out: Found[] = [];
  for (const re of [AMOUNT_BEFORE, AMOUNT_AFTER]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const value = parseFloat(m[1].replace(/,/g, ''));
      if (Number.isFinite(value) && value > 0) out.push({ value, index: m.index, end: m.index + m[0].length });
    }
  }
  out.sort((a, b) => a.index - b.index);
  // drop overlaps (same number matched by both patterns)
  return out.filter((f, i) => i === 0 || f.index >= out[i - 1].end);
}

function firstIndex(re: RegExp, text: string): number {
  re.lastIndex = 0;
  const m = re.exec(text);
  return m ? m.index : -1;
}

function detectType(text: string): 'income' | 'expense' | null {
  const c = firstIndex(STRONG_CREDIT, text);
  const d = firstIndex(STRONG_DEBIT, text);
  // "transferred from your account" is a debit even though "transfer" is neutral
  if (/\b(from your (?:a\/c|acc(?:ount)?|acct|wallet)|from a\/c)\b/i.test(text) && d === -1 && c === -1) return 'expense';
  if (/\b(to your (?:a\/c|acc(?:ount)?|acct|wallet)|in your (?:a\/c|acc(?:ount)?|wallet))\b/i.test(text) && d === -1 && c === -1) return 'income';
  if (c !== -1 && (d === -1 || c < d)) return 'income';
  if (d !== -1) return 'expense';
  const wc = firstIndex(WEAK_CREDIT, text);
  const wd = firstIndex(WEAK_DEBIT, text);
  if (wc !== -1 && (wd === -1 || wc < wd)) return 'income';
  if (wd !== -1) return 'expense';
  return null;
}

const STOP_AFTER = /\s+(?:on|via|ref|reference|avl|avail|available|bal|balance|at|from|to|in|into|dated|date|is|has|for|using|through|trx|txn|tid|id|your|with|of)\b|[.,;:|(]|\s{2,}|$/i;

function detectCounterparty(text: string, type: 'income' | 'expense'): string | null {
  const preps = type === 'income' ? ['from', 'by', 'sender'] : ['to', 'at', 'for', 'beneficiary'];
  for (const p of preps) {
    const re = new RegExp(String.raw`\b${p}\s*:?\s+([A-Za-z][A-Za-z0-9 .&*'/-]{1,40})`, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      let name = m[1];
      const stop = name.search(STOP_AFTER);
      if (stop > 0) name = name.slice(0, stop);
      name = name.trim().replace(/[*.\-/]+$/, '').trim();
      if (name.length < 2) continue;
      if (/^(your|you|a\/c|ac|acc|account|acct|wallet|card|the|rs|pkr|mobile|number|no)\b/i.test(name)) continue;
      return name.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()).slice(0, 32);
    }
  }
  return null;
}

function detectKind(text: string, isRemittance: boolean): SmsKind {
  if (isRemittance) return 'remittance';
  if (/\b(atm|cash withdrawal|cash wdl)\b/i.test(text)) return 'atm';
  if (/\b(bill|utility|k-?electric|lesco|iesco|mepco|fesco|gepco|pesco|sngpl|ssgc|ptcl|recharge|top-?up|mobile load|easyload)\b/i.test(text)) return 'bill';
  if (/\b(pos|purchase|card ending|debit card|credit card|visa|master ?card|paypak|online shopping)\b/i.test(text)) return 'card';
  if (/\b(ibft|raast|transfer|fund|ft|sent|received)\b/i.test(text)) return 'transfer';
  return 'other';
}

export function parseBankSms(rawBody: string): ParsedSms | null {
  const text = normalize(rawBody);
  if (SKIP.test(text) && !PAST_TXN.test(text)) return null;
  if (PROMO.test(text) && !PAST_TXN.test(text)) return null;

  const amounts = findAmounts(text);
  if (amounts.length === 0) return null;

  const type = detectType(text);
  if (!type) return null;

  let balance: number | null = null;
  const txnAmounts: Found[] = [];
  for (const a of amounts) {
    const before = text.slice(Math.max(0, a.index - 28), a.index);
    if (BALANCE_HINT.test(before)) {
      if (balance === null) balance = a.value;
    } else {
      txnAmounts.push(a);
    }
  }
  if (txnAmounts.length === 0) return null;

  const isRemittance = type === 'income' && REMITTANCE.test(text);
  return {
    amount: txnAmounts[0].value,
    type,
    balance,
    counterparty: detectCounterparty(text, type),
    isRemittance,
    kind: detectKind(text, isRemittance),
  };
}

/** 0..6 score: how much a message looks like a bank/wallet transaction alert. */
export function bankLikeness(rawBody: string): number {
  const text = normalize(rawBody);
  let s = 0;
  if (findAmounts(text).length > 0) s += 2;
  if (detectType(text)) s += 2;
  if (/\b(a\/c|acc(?:ount)?|acct|card|wallet|iban)\b/i.test(text)) s += 1;
  if (/\b(bal|balance)\b/i.test(text)) s += 1;
  if (SKIP.test(text) && !PAST_TXN.test(text)) s = Math.min(s, 2);
  return s;
}

export type SenderCandidate = {
  address: string;
  total: number;
  bankLike: number;
  suggested: boolean;
  sample: string;
  lastDate: number;
};

function looksLikePersonalNumber(address: string): boolean {
  const digits = address.replace(/\D/g, '');
  return digits.length >= 10 && /^[+\d\s-]+$/.test(address);
}

/** Groups messages by sender and returns those that send bank-style transaction alerts. */
export function detectBankSenders(messages: SmsMessage[]): SenderCandidate[] {
  const map = new Map<string, SenderCandidate>();
  for (const m of messages) {
    const key = m.address.trim();
    if (!key) continue;
    let c = map.get(key);
    if (!c) {
      c = { address: key, total: 0, bankLike: 0, suggested: false, sample: '', lastDate: 0 };
      map.set(key, c);
    }
    c.total += 1;
    if (bankLikeness(m.body) >= 4 && parseBankSms(m.body)) {
      c.bankLike += 1;
      if (m.date >= c.lastDate) {
        c.sample = m.body.slice(0, 160);
        c.lastDate = m.date;
      }
    }
  }
  return [...map.values()]
    .filter((c) => c.bankLike > 0)
    .map((c) => ({
      ...c,
      suggested: !looksLikePersonalNumber(c.address) && (c.bankLike >= 2 || c.bankLike / c.total >= 0.5),
    }))
    .sort((a, b) => Number(b.suggested) - Number(a.suggested) || b.bankLike - a.bankLike);
}

/** Lower-case key used to remember "this counterparty's credits are Extra". */
export function counterpartyKey(name: string | null): string | null {
  if (!name) return null;
  const k = name.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  return k.length >= 2 ? k : null;
}
