#!/usr/bin/env node
/* OpenStax-style equation check (games/brand/mathfmt.v1.js). No browser: loads the game script in Node with a
   stub page, generates questions in every topic of both courses, and runs the page's own display transforms
   (mfDisp, mfSol) on worked answers, feedback, step-by-step reasons and wrong-choice reasons.
   Fails if the wording changes (ddMath.verify), an equation line is empty, or anything is set in italic
   (this game has no variables). Usage: node tools/check-mathfmt.js [questions per topic, default 200]   (MF_LIST=1 lists the centered lines) */
const fs = require('fs'), vm = require('vm'), path = require('path');
const M = require('../../games/brand/mathfmt.v1.js');
const N = +process.argv[2] || 200;
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
if (!html.includes('games/brand/mathfmt.v1.js')) { console.log('FAIL mathfmt.v1.js is not loaded by index.html'); process.exit(1); }
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const el = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? new Proxy({}, { get: () => () => {}, set: () => true }) : k === 'value' || k === 'innerHTML' || k === 'textContent' ? '' : el(), apply: () => el(), set: () => true });
const ctx = { console, Math, JSON, Date, Number, String, Array, Object, Set, Map, RegExp, Error, Symbol, Proxy, Promise, isFinite, parseFloat, parseInt, URL, URLSearchParams,
  document: el(), navigator: { userAgent: 'node' }, location: { search: '', href: 'http://x/', pathname: '/' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }), setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0, addEventListener() {},
  history: { replaceState() {} }, getComputedStyle: () => ({}), Image: function () {}, fetch: () => Promise.reject(new Error('offline')), ddMath: M };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const s of main) { try { vm.runInContext(s, ctx, { timeout: 60000 }); } catch (e) { /* UI wiring needs a real page; the generators are defined before it */ } }
const G = vm.runInContext('({generate, TOPICS, mfDisp, MF})', ctx);
if (!G.MF) { console.log('FAIL ddMath was not picked up by the page script'); process.exit(1); }
let n = 0, eqs = 0, fails = 0; const seen = new Set(), lines = new Set();
const fail = (m, t) => { fails++; if (fails <= 15) console.log('FAIL', m, '\n     ', String(t).slice(0, 220)); };
function test(before, where) {
  if (!before) return; if (seen.has(before)) return; seen.add(before); n++;
  const after = G.mfDisp(before);
  for (const p of M.verify(before, after)) fail(where + ': ' + p, before);
  if (/<span class="dd-eq">\s*<\/span>/.test(after)) fail(where + ': empty equation', before);
  if (/<i class="dd-v">/.test(after)) fail(where + ': italic in a game with no variables', after);
  if (/<button[^>]*>(?:(?!<\/button>)[\s\S])*dd-eq/.test(after)) fail(where + ': equation inside a button', after);
  eqs += (after.match(/class="dd-eq"/g) || []).length;
  if (process.env.MF_LIST) for (const m of after.matchAll(/<span class="dd-eq">((?:(?!<\/span><\/span>)[\s\S])*)/g)) lines.add(M.plain(m[1]).replace(/\d+/g, '#'));
}
for (const course of ['1A', '3A']) for (const t of Object.keys(G.TOPICS)) for (let i = 0; i < N; i++) {
  let q; try { q = G.generate(t, { course }); } catch (e) { continue; }
  if (q.solution) { test(`<b>Correct!</b> <span class="xp-pop">+17 XP</span><div class="sol">${q.solution}</div>`, t + ' solution');
    test(`<b>Not quite.</b> Check the rule and try again.<div class="sol">Answer: <b>${q.answer}</b>${q.solution}</div>`, t + ' quiz answer'); }
  if (typeof q.check === 'function' && q.kind !== 'build') { const a = String(q.answer || '').replace(/<[^>]*>/g, '');
    for (const w of [a.toLowerCase(), a.slice(0, -1), a.replace(/ide$/, 'ate'), a.replace(/[₀-₉]/g, ''), 'NaCl', 'sodium chloride', 'mono' + a]) {
      let r; try { r = q.check(w); } catch (e) { continue; } if (r && r.note) test(`<b>Not quite.</b> ${r.note}`, t + ' mistake note'); } }
  for (const c of q.choices || []) if (c.why) test(`<b>Not quite.</b> ${c.why}`, t + ' choice why');
  for (const s of q.steps || []) { const r = (s.choices || []).find(c => c.ok); if (r) test(`<b>${r.html}</b>. ${s.why || ''}`, t + ' step');
    for (const c of s.choices || []) if (!c.ok) test('Not that one. ' + (c.why || 'Try another.'), t + ' step why'); }
}
const ck = G.mfDisp('<ol><li>Check: 2(+3) + 3(−2) = 0 ✓</li></ol>');
if (!/<li>Check:<span class="dd-eq">/.test(ck)) fail('the charge check is not a centered line', ck);
if (process.env.MF_LIST) console.log([...lines].join('\n'));
console.log(`${fails ? 'FAILED' : 'OK'} mathfmt: ${n} distinct texts, ${eqs} centered equation lines, ${fails} problems`);
process.exit(fails ? 1 : 0);
