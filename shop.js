'use strict';
// The shop of Noor Premium. It decides nothing: prices, numbers, texts and codes
// all come from the server, which matches each TrxID with the SMS of the payment.
{
  const API = 'https://yyjhgjibdokwqctalgrd.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_qiKQ9Gl4whHJL_S_gStoMA_wRhvwVXu'; // the public key, the same as in the apps
  const $ = i => document.getElementById(i), root = document.documentElement;
  const keep = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const kept = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

  // the page under en/ is in English for good; its button leads to the one in Bangla
  const to = $('lang').dataset.to, title = document.querySelector('title'), bnTitle = title.textContent;
  let en = !!to, shop = null, failed = false, busy = false, timer = 0, looks = 0;
  // what this visitor is doing; it survives a closed page
  let me = Object.assign({step: 0, days: 0, price: 0, method: '', number: '', trx: '', sender: '', code: '', used: false}, kept('noor-buy'));
  const save = () => keep('noor-buy', me);

  // words
  const say = (b, e) => en ? e : b;
  const digits = s => en ? String(s) : String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const latin = s => s.replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6);
  const taka = n => '৳' + digits(Number(n) % 1 ? Number(n).toFixed(2) : Number(n));
  const dayWords = n => digits(n) + (en ? n === 1 ? ' day' : ' days' : ' দিন');
  const ways = {bkash: ['বিকাশ', 'bKash', '#c8105f'], nagad: ['নগদ', 'Nagad', '#c94a0c'], rocket: ['রকেট', 'Rocket', '#8c3494']};
  const wayName = m => ways[m] ? say(ways[m][0], ways[m][1]) : m;
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

  const words = [...document.querySelectorAll('[data-k]')].map(e => ({e, k: e.dataset.k, bn: e.textContent, en: e.dataset.en}));
  function write() {
    root.lang = en ? 'en' : 'bn';
    const own = shop?.texts ?? {};
    for (const w of words) {
      const t = String(own[w.k]?.[en ? 1 : 0] || (en ? w.en : w.bn));
      if (w.e.textContent !== t) w.e.textContent = t; // a heading that is just moving in is left alone
    }
    document.title = say(bnTitle, title.dataset.en);
    $('lang').textContent = say('English', 'বাংলা');
    $('lang').lang = en ? 'bn' : 'en';
    const n = shop?.notice, text = n?.on ? String((en ? n.en : n.bn) || n.bn || n.en || '') : '';
    $('notice').textContent = text;
    $('notice').hidden = !text;
  }

  async function ask(name, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch(API + name, {method: 'POST', signal: stop.signal, headers: {apikey: KEY, 'Content-Type': 'application/json'}, body: JSON.stringify(body ?? {})});
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  /** The TrxID out of whatever was pasted: the id itself or the whole SMS. */
  function trxIn(text) {
    const id = /(?:trx|txn|tnx|transaction)\s*\.?\s*(?:id|no)?\s*[:#.\-]?\s*([A-Za-z0-9]{6,20})\b/i.exec(text)?.[1] ?? /^\s*([A-Za-z0-9]{6,20})\s*$/.exec(text)?.[1];
    return id && /\d/.test(id) && !/^(88)?01\d{9}$/.test(id) ? id.toUpperCase() : null;
  }
  const phone = s => { const d = latin(s).replace(/\D/g, ''); return /^(88)?01[3-9]\d{8}$/.test(d) ? d.slice(-11) : null; };

  const trouble = s => ({
    bad_trx: say('TrxID-টা ঠিক মনে হচ্ছে না, SMS দেখে আরেকবার লিখুন।', 'This TrxID does not look right. Check the SMS and write it again.'),
    bad_number: say('নাম্বারটা ১১ সংখ্যায় লিখুন, যেমন 01712345678।', 'Write the 11 digit number, like 01712345678.'),
    bad_plan: say('এই প্যাকেজটা আর নেই। অন্য একটা বেছে নিন।', 'This plan is gone. Please pick another.'),
    bad_method: say('এই মাধ্যমে এখন টাকা নেওয়া হচ্ছে না।', 'This way of paying is closed right now.'),
    used: say('এই TrxID দিয়ে আগেই একবার প্রিমিয়াম বা দান নেওয়া হয়েছে। নতুন SMS-এর TrxID দিন। আগে এখান থেকে কিনে থাকলে, তখন যে নাম্বার দিয়েছিলেন সেটাই লিখুন।', 'This TrxID was already used. Use the one from the new SMS. If you bought here before, write the same number as then.'),
    mismatch: say('টাকাটা এসেছে, কিন্তু পরিমাণ বা নাম্বার মিলছে না। প্যাকেজ আর নাম্বার ঠিক আছে কি না দেখুন। সব ঠিক থাকলে আর কিছু করতে হবে না, আমরা দেখে মিলিয়ে দেব।', 'The money arrived, but the amount or the number is different. Check the plan and the number. If both are right, there is nothing more to do: we will look at it ourselves.'),
    rejected: say('এই TrxID-র সাথে কোনো টাকা মেলেনি, তাই কোড দেওয়া যায়নি। SMS দেখে TrxID আর নাম্বার আরেকবার মিলিয়ে নিন।', 'No payment was found for this TrxID, so there is no code. Compare the TrxID and the number with your SMS.'),
    missing: say('এই TrxID আর নাম্বার দিয়ে কিছু পাইনি। দুটোই আরেকবার মিলিয়ে দেখুন।', 'Nothing was found for this TrxID and number. Please check both again.'),
    too_many: say('অনেকবার চেষ্টা হয়েছে। এক ঘণ্টা পরে আবার করুন, আপনার টাকা হারাবে না।', 'Too many tries. Please try again in an hour. Your money is not lost.'),
  })[s] ?? say('ইন্টারনেট পাচ্ছি না। টাকা পাঠিয়ে থাকলে চিন্তা নেই, একটু পরে আবার চাপুন।', 'No internet. If you already sent the money, do not worry. Press again in a moment.');

  function bad(id, status, ...fields) {
    $(id).hidden = !status;
    $(id).textContent = status ? trouble(status) : '';
    for (const i of id === 'bad' ? ['trx', 'sender'] : ['trx2', 'sender2']) $(i).setAttribute('aria-invalid', fields.includes(i));
    if (fields.length) $(fields[0]).focus();
  }

  // drawing
  function plans() {
    const l = shop?.plans ?? [], daily = p => p.price / p.days, best = l.length > 1 ? l.reduce((a, b) => daily(b) < daily(a) ? b : a) : null;
    if (l.length && !l.some(p => p.days === me.days)) me.days = (best ?? l[0]).days;
    const open = shop?.open && l.length && shop.methods.length;
    $('plans').replaceChildren(...(open ? l : []).map(p => {
      const on = p.days === me.days, b = make('button', undefined, 'plan lit');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
      if (p === best) b.append(make('span', say('সবচেয়ে সাশ্রয়ী', 'Best value'), 't'));
      b.append(make('span', dayWords(p.days), 'd'), make('b', taka(p.price)));
const less = Math.round(daily(l[0]) * p.days - p.price); // against the shortest plan bought again and again
      b.append(make('span', less > 0 ? say(`${taka(less)} কম লাগে`, `You save ${taka(less)}`) : '', 'm'));
      b.onclick = () => { me.days = p.days; save(); draw(); $('plans').querySelector('[aria-checked=true]').focus(); };
      return b;
    }));
    // a hanging lamp over each plan, in its place whatever is chosen below
    if ($('pends').children.length !== $('plans').children.length) $('pends').replaceChildren(...[...$('plans').children].map(() => {
      const d = make('div', undefined, 'pend lit'), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      u.setAttribute('href', '#pend');
      s.append(u);
      d.append(make('i', undefined, 'beam'), make('i', undefined, 'halo'), s);
      return d;
    }));
    const p = l.find(p => p.days === me.days);
    $('toPay').hidden = !open;
    if (p) $('toPay').textContent = say(`${dayWords(p.days)} নেব, ${taka(p.price)}`, `Take ${dayWords(p.days)} for ${taka(p.price)}`);
    $('shopstate').textContent = open ? '' : shop ? say('এখানে কেনা আপাতত বন্ধ আছে। কদিন পরে আবার দেখুন।', 'The shop is closed for now. Please look again in a few days.')
      : failed ? say('ইন্টারনেট পাচ্ছি না। লাইন এলে প্যাকেজগুলো নিজেই চলে আসবে।', 'No internet. The plans will appear by themselves when you are back online.') : say('প্যাকেজগুলো আনছি…', 'Getting the plans…');
  }
  $('plans').onkeydown = e => {
    const go = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key], l = [...$('plans').children];
    if (!go || !l.length) return;
    e.preventDefault();
    l[(l.indexOf(document.activeElement) + go + l.length) % l.length].click();
  };

  function pay() {
    const l = shop?.methods ?? [];
    if (l.length && !l.some(m => m.method === me.method)) me.method = l[0].method;
    me.number = l.find(m => m.method === me.method)?.number ?? me.number;
    me.price = shop?.plans.find(p => p.days === me.days)?.price ?? me.price;
    const name = wayName(me.method), kind = me.method === 'nagad' ? 'TxnID' : 'TrxID';
    root.style.setProperty('--way', ways[me.method]?.[2] ?? '#12735b');
    $('ways').hidden = l.length < 2;
    $('ways').replaceChildren(...l.map(m => {
      const b = make('button', wayName(m.method));
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', m.method === me.method);
      b.onclick = () => { me.method = m.method; save(); draw(); };
      return b;
    }));
    $('payTitle').textContent = say(`${name} থেকে টাকাটা পাঠিয়ে দিন`, `Send the money with ${name}`);
    $('number').textContent = me.number;
    $('amount').textContent = taka(me.price);
    for (const i of ['copyNumber', 'copyAmount', 'copyCode']) $(i).textContent = say('কপি', 'Copy');
    $('how').replaceChildren(...[
      say(`ফোনে ${name} অ্যাপ খুলুন।`, `Open the ${name} app on your phone.`),
      say('“সেন্ড মানি”-তে চাপ দিন।', 'Tap “Send Money”.'),
      say('উপরের নাম্বার আর টাকার পরিমাণ বসিয়ে পাঠিয়ে দিন।', 'Put in the number and the amount above, and send.')].map(t => make('li', t)));
    $('proofSay').textContent = say(`টাকা পাঠানোর পর ${name} থেকে একটা SMS এসেছে। তার ভেতরে একটা কোড থাকে, নাম ${kind}।`, `${name} sent you an SMS after the payment. There is a code in it, called ${kind}.`);
    $('sms').replaceChildren(make('small', say('SMS-টা দেখতে এমন, দাগ দেওয়া অংশটাই লাগবে:', 'The SMS looks like this. The marked part is what we need:')),
      `Send Money Tk ${Number(me.price).toFixed(2)} successful. Fee Tk 0.00. ${kind} `, make('mark', 'DAB1C2D3E4'), ' at 28/12/2026');
  }

  function end() {
    const done = !!me.code;
    $('wait').hidden = done;
    $('done').hidden = !done;
    $('mine').textContent = `TrxID ${me.trx}, ${me.sender}`;
    if (!done) return;
    $('code').textContent = me.code;
    const [n, ...unit] = dayWords(me.days).split(' ');
    $('codeDays').replaceChildren(n + ' ', make('br'), unit.join(' '));
    $('codestate').textContent = me.used ? say('এই কোডটা ব্যবহার হয়ে গেছে, প্রিমিয়াম চালু আছে যে অ্যাকাউন্টে বসানো হয়েছে সেখানে।', 'This code has been used. Premium is on in the account where it was typed.') : '';
    $('useit').hidden = me.used;
    // straight into the app, where the code is already filled in
    const a = /Android/i.test(navigator.userAgent), w = /Windows/i.test(navigator.userAgent), at = 'redeem/' + me.code;
    $('inapp').hidden = me.used || !(a || w);
    $('inapp').href = a ? `intent://${at}#Intent;scheme=noor;package=com.noor.noor_salah;end` : `noor://${at}`;
  }

  function draw() {
    write();
    plans();
    pay();
    end();
    for (let i = 0; i < 4; i++) $('s' + i).hidden = i !== me.step;
    [...$('steps').children].forEach((e, i) => {
      e.className = i < me.step || me.code ? 'was' : i === me.step ? 'on' : '';
      i === me.step ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current');
    });
  }

  function step(n, scroll = true) {
    me.step = n;
    save();
    bad('bad');
    draw();
    if (!scroll) return;
    $('buy').scrollIntoView();
    [...document.querySelectorAll('#s' + n + ' h2')].find(h => h.offsetParent)?.focus({preventScroll: true});
  }

  // the server's answer about one payment
  function heard(r, id) {
    if (r.status === 'done') {
      me.code = r.code;
      me.days = r.days;
      me.used = !!r.used;
      clearTimeout(timer);
      step(3);
    } else if (r.status === 'pending') {
      if (r.days) me.days = r.days;
      me.code = '';
      looks = 0;
      $('waitstate').textContent = '';
      step(3);
      later();
    } else bad(id, r.status, ...{bad_trx: [id === 'bad' ? 'trx' : 'trx2'], bad_number: [id === 'bad' ? 'sender' : 'sender2']}[r.status] ?? []);
  }

  async function submit(e, id, trx, sender, button, go) {
    e.preventDefault();
    if (busy) return;
    const t = trxIn(trx.value) ?? trx.value.trim().toUpperCase(), n = phone(sender.value);
    if (!/^[A-Z0-9]{6,20}$/.test(t)) return bad(id, 'bad_trx', trx.id);
    if (!n) return bad(id, 'bad_number', sender.id);
    bad(id);
    busy = button.disabled = true;
    try {
      const r = await go(t, n);
      if (r.status === 'done' || r.status === 'pending' || id === 'bad') {
        me.trx = t;
        me.sender = n;
        save();
      }
      heard(r, id);
    } catch { bad(id, 'offline'); }
    busy = button.disabled = false;
  }
  $('s2').onsubmit = e => submit(e, 'bad', $('trx'), $('sender'), $('send'), (t, n) => ask('web_buy', {p_days: me.days, p_method: me.method, p_trx: t, p_sender: n}));
  $('find').onsubmit = e => submit(e, 'bad2', $('trx2'), $('sender2'), $('findgo'), (t, n) => ask('web_code', {p_trx: t, p_sender: n}));

  // the whole SMS was pasted into the box
  for (const i of ['trx', 'trx2']) $(i).oninput = () => {
    const v = $(i).value, id = trxIn(v);
    if (id && v.trim().length > 20) $(i).value = id;
    bad(i === 'trx' ? 'bad' : 'bad2');
  };

  async function look() {
    if (me.step !== 3 || !me.trx || (me.code && me.used)) return;
    try {
      const r = await ask('web_code', {p_trx: me.trx, p_sender: me.sender}), had = me.code;
      if (r.status === 'done') {
        me.code = r.code;
        me.days = r.days;
        me.used = !!r.used;
        had ? (save(), draw()) : step(3);
        return;
      }
      if (had) return;
      $('waitstate').textContent = r.status !== 'pending' ? trouble(r.status)
        : looks > 14 ? say('এখনো SMS আসেনি। TrxID আর নাম্বার ঠিক থাকলে অপেক্ষা করুন, এলেই কোড পাবেন। টাকা হারাবে না।', 'The SMS is not here yet. If the TrxID and number are right, just wait. Your money is not lost.') : '';
    } catch { if (!me.code) $('waitstate').textContent = trouble('offline'); }
  }
  /** Looks again now and then, less often with time. */
  function later() {
    clearTimeout(timer);
    if (me.step !== 3 || me.code || looks > 60) return;
    timer = setTimeout(async () => {
      looks++;
      if (!document.hidden) await look();
      later();
    }, looks < 15 ? 6000 : 20000);
  }
  $('look').onclick = async () => {
    $('look').disabled = true;
    await look();
    $('look').disabled = false;
    looks = Math.min(looks, 15);
    later();
  };

  // small things
  $('toPay').onclick = () => step(1);
  $('toProof').onclick = () => {
    $('trx').value = me.trx;
    if (!$('sender').value) $('sender').value = me.sender;
    step(2);
  };
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => step(Number(b.dataset.back));
  $('fix').onclick = () => { clearTimeout(timer); $('trx').value = me.trx; $('sender').value = me.sender; step(2); };
  $('more').onclick = () => { Object.assign(me, {trx: '', code: '', used: false, days: 0}); $('trx').value = ''; step(0); };
  for (const [b, what] of [['copyNumber', () => me.number], ['copyAmount', () => String(Number(me.price))], ['copyCode', () => me.code]]) $(b).onclick = async () => {
    try { await navigator.clipboard.writeText(what()); } catch {
      const i = make('input');
      i.value = what();
      document.body.append(i);
      i.select();
      document.execCommand('copy');
      i.remove();
    }
    $(b).textContent = say('কপি হয়েছে', 'Copied');
    setTimeout(() => $(b).textContent = say('কপি', 'Copy'), 1800);
  };
  $('lang').onclick = () => { if (to) return location.assign(to); en = !en; keep('noor-lang', en ? 'en' : 'bn'); draw(); };

  // the "Desktop site" switch of a phone browser: a wide page on a small screen
  const far = () => root.classList.toggle('far', matchMedia('(pointer: coarse)').matches && innerWidth > 860 && Math.min(screen.width, screen.height) < 600);
  far();
  addEventListener('load', far);

  async function open() {
    try {
      shop = await ask('web_shop');
      failed = false;
      keep('noor-shop', {texts: shop.texts, notice: shop.notice});
    } catch { failed = true; }
    draw();
  }
  if (!to) en = (new URLSearchParams(location.search).get('lang') ?? kept('noor-lang')) === 'en';
  { // the texts of the last visit first, so that the page does not change under the reader
    const old = kept('noor-shop');
    if (old) { shop = {...old, plans: [], methods: []}; write(); shop = null; }
  }
  if (me.step === 3 && !me.trx) me.step = 0;
  $('trx').value = me.trx;
  $('sender').value = me.sender;
  draw();
  open();
  if (me.step === 3) { look(); later(); }
  addEventListener('online', () => { if (!shop) open(); if (me.step === 3) look(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me.step === 3) look(); });
}
