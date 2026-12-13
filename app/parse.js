/* Turns payment notifications and bank SMS text into draft transactions. No DOM access, so it is testable.
   Nothing here records a transaction by itself: every result waits for the user's approval. */
(function (root) {
  'use strict';
  const S = typeof module !== 'undefined' && module.exports ? require('./store.js') : root.Store;

  const AMOUNT = /(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  const SECRET = /\b(otp|one[- ]?time (password|pass ?code|pin)|(verification|security|secure|authentication|authorization|login) code|passcode|password|cvv)\b/i;
  const NOT_PAID = /\b(failed|declined|unsuccessful|not (been )?(debited|processed)|request(ed|ing|s)?|will be|is due|due (on|by|date)|overdue|reminder|autopay (set|scheduled)|pre-?approved|eligible|apply now|offer|win|up ?to)\b/i;

  // Category guesses for a first-time merchant. After you approve one, your own choice is remembered.
  const KEYWORDS = [
    ['food', /swiggy|zomato|domino|pizza|kfc|mcdonald|restaurant|cafe|bakery|biryani|tiffin/i],
    ['transport', /uber|ola\b|rapido|irctc|metro|petrol|fuel|hpcl|iocl|bpcl|fastag|redbus/i],
    ['bills', /netflix|spotify|hotstar|prime|youtube|google play|recharge|jio|airtel|vodafone|\bvi\b|broadband|electricity/i],
    ['household', /bigbasket|blinkit|zepto|instamart|dmart|supermarket|grocer|rent\b/i],
    ['apparel', /myntra|ajio|trends|zudio|fashion/i],
    ['health', /pharm|apollo|medplus|hospital|clinic|1mg/i],
    ['emi', /\bemi\b|loan/i],
    ['invest', /zerodha|groww|mutual fund|\bsip\b|upstox/i],
  ];

  function findAmount(text) {
    for (const m of text.matchAll(AMOUNT)) {
      const before = text.slice(Math.max(0, m.index - 24), m.index);
      if (/\b(bal(ance)?|limit|lmt|available|avl|outstanding)\b[^\d]*$/i.test(before)) continue;
      const value = Math.round(Number(m[1].replace(/,/g, '')) * 100);
      if (value > 0 && Number.isSafeInteger(value)) return value;
    }
    return 0;
  }

  function findType(text) {
    if (/\b(atm|cash)\b.*\b(withdrawn|withdrawal|wdl)\b|\b(withdrawn|withdrawal|wdl)\b/i.test(text)) return 'transfer';
    if (/\b(paid|sent) you\b|\byou('ve| have)? received\b/i.test(text)) return 'income';
    // Bank messages often say "your a/c debited; SHOP credited", so a debit wins.
    if (/\b(debited|spent|purchase of)\b/i.test(text)) return 'expense';
    if (/\b(credited|received|deposited|refund(ed)?)\b/i.test(text)) return 'income';
    if (/\b(paid|sent|payment (of|to)|txn of|transaction of|transferred)\b/i.test(text)) return 'expense';
    return '';
  }

  function findMerchant(text, type) {
    const end = '(?=\\s+(?:on|via|using|from|to|ref|upi|for|with|is|was|has|successful(?:ly)?)\\b|\\s*[.;,:(\\n]|\\s*$)';
    const name = "([A-Za-z0-9][A-Za-z0-9@&._'* -]{1,39}?)";
    const patterns = type === 'income'
      ? [`^${name}\\s+(?:paid|sent) you\\b`, `\\bfrom\\s+(?:VPA\\s+)?${name}${end}`, `\\bby\\s+${name}${end}`]
      : [`;\\s*${name}\\s+credited\\b`, `\\b(?:to|at)\\s+(?:VPA\\s+)?${name}${end}`, `\\btowards\\s+${name}${end}`, `\\bon\\s+((?!\\d)[A-Za-z][A-Za-z0-9&._'* -]{1,39}?)${end}`];
    for (const source of patterns) {
      for (const m of text.matchAll(new RegExp(source, 'gim'))) {
        const found = m[1].trim().replace(/\.+$/, '');
        if (!/^(your|you|the|a\/?c|acct|account|bank|card|upi|rs|inr|\d+$|x+\d)/i.test(found)) return found;
      }
    }
    return '';
  }

  function parse(message) {
    const text = [message.title, message.text].filter(Boolean).join('\n').replace(/[ \t]+/g, ' ').slice(0, 600);
    if (SECRET.test(text) || NOT_PAID.test(text)) return null;
    const amount = findAmount(text), type = findType(text);
    if (!amount || !type) return null;
    const body = String(message.text || message.title || '');
    return {
      type, amount, text,
      merchant: type === 'transfer' ? 'Cash withdrawal' : findMerchant(body, type) || findMerchant(String(message.title || ''), type),
      card: /\b(credit card|card (ending|xx|no)|\bcc\b)/i.test(text),
    };
  }

  function pickCategory(data, type, merchant, text) {
    const key = merchant.toLowerCase();
    if (key) {
      for (let i = data.tx.length - 1; i >= 0; i--) {
        const t = data.tx[i];
        if (t.type === type && (t.note || '').toLowerCase() === key) return t.categoryId;
      }
    }
    const list = data.categories[type];
    const has = (id) => list.some((c) => c.id === id);
    if (type === 'income') return /salary/i.test(text) && has('salary') ? 'salary' : has('iother') ? 'iother' : list[0].id;
    const guess = KEYWORDS.find(([id, re]) => has(id) && re.test(merchant + ' ' + text));
    return guess ? guess[0] : has('other') ? 'other' : list[0].id;
  }

  function pickAccount(data, group) {
    return (data.accounts.find((a) => a.group === group) || data.accounts.find((a) => a.group === 'Accounts') || data.accounts[0]).id;
  }

  const REPEAT_WINDOW = 10 * 60 * 1000;   // the same app re-posting the same message
  const PAIR_WINDOW = 5 * 60 * 1000;      // bank SMS and payment app reporting one payment

  /** Adds drafts for the payment messages in `messages` ({app, title, text, at}). Returns how many. */
  function ingest(data, messages) {
    let added = 0;
    for (const message of messages) {
      const p = parse(message);
      if (!p) continue;
      const at = Number(message.at) || Date.now(), app = String(message.app || '');
      if (data.seen.some((s) => s.app === app && s.text === p.text && Math.abs(at - s.at) < REPEAT_WINDOW)) continue;
      const pair = data.seen.find((s) => s.app !== app && !s.paired && s.type === p.type && s.amount === p.amount && Math.abs(at - s.at) < PAIR_WINDOW);
      data.seen.push({ app, text: p.text, type: p.type, amount: p.amount, at, paired: !!pair });
      if (pair) { pair.paired = true; continue; }

      const when = new Date(at);
      const draft = { id: S.uid(), type: p.type, amount: p.amount, date: S.ymd(when), time: when.toTimeString().slice(0, 5), note: p.merchant, desc: '', source: app, text: p.text };
      if (p.type === 'transfer') {
        draft.accountId = pickAccount(data, 'Accounts');
        draft.toAccountId = pickAccount(data, 'Cash');
      } else {
        draft.accountId = pickAccount(data, p.card ? 'Card' : 'Accounts');
        draft.categoryId = pickCategory(data, p.type, p.merchant, p.text);
      }
      data.drafts.push(draft);
      added++;
    }
    if (data.seen.length > 200) data.seen = data.seen.slice(-200);
    return added;
  }

  function approve(data, id) {
    const i = data.drafts.findIndex((d) => d.id === id);
    if (i < 0) return null;
    const tx = Object.assign({}, data.drafts[i]);
    delete tx.source; delete tx.text;
    if (tx.type === 'transfer' && tx.accountId === tx.toAccountId) return null;
    data.drafts.splice(i, 1);
    data.tx.push(tx);
    return tx;
  }

  const api = { parse, ingest, approve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Parse = api;
})(typeof window !== 'undefined' ? window : globalThis);
