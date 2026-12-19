import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBankSms, detectBankSenders, counterpartyKey } from '../src/lib/smsParser.ts';

test('card debit with available balance', () => {
  const r = parseBankSms('Dear Customer, PKR 2,500.00 has been debited from your A/C **1234 on 18-Dec-26 at KFC GULBERG. Avl Bal PKR 45,210.50');
  assert.ok(r);
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 2500);
  assert.equal(r.balance, 45210.5);
  assert.equal(r.counterparty, 'Kfc Gulberg');
});

test('home remittance credit is flagged', () => {
  const r = parseBankSms('Your A/C 01xx345 has been credited with Rs.50,000 Home Remittance from AHMED KHAN via Western Union. Bal: Rs.95,210');
  assert.ok(r);
  assert.equal(r.type, 'income');
  assert.equal(r.amount, 50000);
  assert.equal(r.isRemittance, true);
  assert.equal(r.kind, 'remittance');
  assert.equal(r.balance, 95210);
  assert.equal(r.counterparty, 'Ahmed Khan');
});

test('wallet receive', () => {
  const r = parseBankSms('You have received Rs 1500 from Ali Raza in your JazzCash account. TID 123. Balance Rs 3,400');
  assert.ok(r);
  assert.equal(r.type, 'income');
  assert.equal(r.amount, 1500);
  assert.equal(r.balance, 3400);
  assert.equal(r.counterparty, 'Ali Raza');
  assert.equal(r.isRemittance, false);
});

test('transfer out via Raast', () => {
  const r = parseBankSms('Rs.12,000 transferred from your a/c to Usman Store via Raast on 19-12-2026. Ref 9981');
  assert.ok(r);
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 12000);
  assert.equal(r.counterparty, 'Usman Store');
});

test('ATM withdrawal', () => {
  const r = parseBankSms('Cash withdrawal of PKR 10,000 from ATM on 18/12. Available balance PKR 20,000');
  assert.ok(r);
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 10000);
  assert.equal(r.balance, 20000);
  assert.equal(r.kind, 'atm');
});

test('amount written after number', () => {
  const r = parseBankSms('500 Rs debited from your account for Mobile Load');
  assert.ok(r);
  assert.equal(r.amount, 500);
  assert.equal(r.type, 'expense');
  assert.equal(r.kind, 'bill');
});

test('bill payment', () => {
  const r = parseBankSms('Payment of Rs. 3,250 for K-Electric bill paid successfully from A/C ***12.');
  assert.ok(r);
  assert.equal(r.amount, 3250);
  assert.equal(r.type, 'expense');
  assert.equal(r.kind, 'bill');
});

test('OTP and promotions are ignored', () => {
  assert.equal(parseBankSms('Your OTP for transaction of Rs 5,000 is 123456. Do not share.'), null);
  assert.equal(parseBankSms('Congratulations! You are eligible for a loan of up to Rs 500,000. Apply now'), null);
  assert.equal(parseBankSms('Hello bhai, kal milte hain'), null);
});

test('detects bank senders and ignores personal chats', () => {
  const msgs = [
    { id: '1', address: 'HBL', body: 'PKR 2,500 has been debited from your A/C at KFC. Avl Bal PKR 45,210', date: 1 },
    { id: '2', address: 'HBL', body: 'Your A/C has been credited with Rs.50,000 from AHMED. Bal: Rs.95,210', date: 2 },
    { id: '3', address: 'HBL', body: 'Your OTP is 1234', date: 3 },
    { id: '4', address: '+923001234567', body: 'bhai 500 rs bhej do', date: 4 },
    { id: '5', address: 'Daraz', body: 'Mega sale! Get up to 50% off', date: 5 },
  ];
  const s = detectBankSenders(msgs);
  assert.equal(s.length, 1);
  assert.equal(s[0].address, 'HBL');
  assert.equal(s[0].bankLike, 2);
  assert.equal(s[0].suggested, true);
});

test('counterparty key', () => {
  assert.equal(counterpartyKey('Ahmed  Khan.'), 'ahmed khan');
  assert.equal(counterpartyKey(null), null);
});
