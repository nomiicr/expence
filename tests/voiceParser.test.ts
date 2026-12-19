import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVoice, parseVoiceMulti, extractAmount } from '../src/lib/voiceParser.ts';
import { DEFAULT_CATEGORIES } from '../src/lib/categories.ts';

const cats = DEFAULT_CATEGORIES.map((c) => ({ key: c.key, type: c.type, keywords: c.keywords }));

const cases: [string, number | null, string | null, 'expense' | 'income'][] = [
  ['maine 200 ka petrol dalwaya', 200, 'fuel', 'expense'],
  ['yaar maine abhi 2000 ki machli khai hai', 2000, 'food', 'expense'],
  ['salary 1 lakh mili', 100000, 'salary', 'income'],
  ['do hazar ka sauda liya', 2000, 'groceries', 'expense'],
  ['میں نے پانچ سو کی دوائی لی', 500, 'health', 'expense'],
  ['maine ek burger khaya', null, 'food', 'expense'],
  ['dhai lakh rent diya', 250000, 'rent', 'expense'],
  ['uber 850', 850, 'transport', 'expense'],
  ['۱۵۰۰ کا پٹرول', 1500, 'fuel', 'expense'],
  ['I spent 1,250 on medicine', 1250, 'health', 'expense'],
  ['pachas rupay ki chai', 50, 'food', 'expense'],
  ['2.5k bijli ka bill', 2500, 'bills', 'expense'],
];

for (const [text, amount, cat, type] of cases) {
  test(`voice: ${text}`, () => {
    const r = parseVoice(text, cats);
    assert.equal(r.amount, amount);
    assert.equal(r.categoryKey, cat);
    assert.equal(r.type, type);
  });
}

test('mujhe do is not an amount', () => {
  assert.equal(extractAmount('mujhe do'), null);
  assert.equal(extractAmount('do sau pachas'), 250);
  assert.equal(extractAmount('teen hazar paanch sau'), 3500);
});

test('multi: three entries in one sentence', () => {
  const r = parseVoiceMulti('maine 1800 rupay ki machli khai maine 200 rupay ka petrol dalwaya aur apne bete ko doctor ke pass le gaya 1700 rupay lage', cats);
  assert.deepEqual(r.map((x) => [x.amount, x.categoryKey]), [[1800, 'food'], [200, 'fuel'], [1700, 'health']]);
});

test('multi: single entry stays single', () => {
  const r = parseVoiceMulti('200 ka petrol', cats);
  assert.equal(r.length, 1);
  assert.equal(r[0].amount, 200);
});

test('multi: comma separated, amount after words', () => {
  const r = parseVoiceMulti('machli 1800, petrol 200, doctor 1700', cats);
  assert.deepEqual(r.map((x) => [x.amount, x.categoryKey]), [[1800, 'food'], [200, 'fuel'], [1700, 'health']]);
});
