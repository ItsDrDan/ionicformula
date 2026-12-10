#!/usr/bin/env node
/* node tools/check-oldnames.js : older -ous/-ic metal names (Dr. Dan's Week 4 lab lecture, slide 9).
   Loads the game script in Node (stub page, like check-mathfmt.js) and checks:
   1. each Type II cation in the game has the older name on his slide (cuprous Cu⁺ … plumbic Pb⁴⁺; mercurous = Hg₂²⁺);
   2. Formula → Name accepts the older name ("ferric chloride" for FeCl₃) in both courses, still accepts the Roman
      numeral name, and marks the other name of the pair ("ferrous chloride" for FeCl₃) as a wrong charge;
   3. CHEM 3A Name → Formula prompts that use an older name ("plumbous chloride") have the formula an independent
      swap-drop gives from the slide's charge, the step-by-step ion step has one right choice with that charge and a
      reason on every wrong choice, and the solution says "older name";
   4. CHEM 1A never gets an older-name prompt.
   Usage: node tools/check-oldnames.js [questions per topic, default 400] */
const fs = require('fs'), vm = require('vm'), path = require('path');
const N = +process.argv[2] || 400;
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const el = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? new Proxy({}, { get: () => () => {}, set: () => true }) : k === 'value' || k === 'innerHTML' || k === 'textContent' ? '' : el(), apply: () => el(), set: () => true });
const ctx = { console, Math, JSON, Date, Number, String, Array, Object, Set, Map, RegExp, Error, Symbol, Proxy, Promise, isFinite, parseFloat, parseInt, URL, URLSearchParams,
  document: el(), navigator: { userAgent: 'node' }, location: { search: '', href: 'http://x/', pathname: '/' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }), setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0, addEventListener() {},
  history: { replaceState() {} }, getComputedStyle: () => ({}), Image: function () {}, fetch: () => Promise.reject(new Error('offline')) };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const s of main) { try { vm.runInContext(s, ctx, { timeout: 60000 }); } catch (e) { /* UI wiring needs a real page; the generators are defined before it */ } }
const G = vm.runInContext('({generate, CATIONS, ionicNameCheck, oldNameOf, atomCount})', ctx);
let fails = 0, n = 0; const bad = (m) => { fails++; if (fails <= 20) console.log('FAIL', m); };
/* 1. the slide's table, typed here independently of the game */
const SLIDE = { Cu1: ['cuprous', 'Cu', 1], Cu2: ['cupric', 'Cu', 2], Hg2_1: ['mercurous', 'Hg', 1], Hg: ['mercuric', 'Hg', 2], Cr2: ['chromous', 'Cr', 2], Cr: ['chromic', 'Cr', 3],
  Fe2: ['ferrous', 'Fe', 2], Fe3: ['ferric', 'Fe', 3], Co: ['cobaltous', 'Co', 2], Sn2: ['stannous', 'Sn', 2], Sn: ['stannic', 'Sn', 4], Pb2: ['plumbous', 'Pb', 2], Pb4: ['plumbic', 'Pb', 4] };
const PARTNER = { cuprous: 'cupric', mercurous: 'mercuric', chromous: 'chromic', ferrous: 'ferric', cobaltous: 'cobaltic', stannous: 'stannic', plumbous: 'plumbic' };
for (const k of Object.keys(PARTNER)) PARTNER[PARTNER[k]] = k;
for (const c of G.CATIONS) { const want = SLIDE[c.id] ? SLIDE[c.id][0] : ''; if (G.oldNameOf(c) !== want) bad(`${c.id}: older name "${G.oldNameOf(c)}", slide says "${want}"`); }
const gcd = (a, b) => b ? gcd(b, a % b) : a;
for (const course of ['3A', '1A']) {
  /* 2. Formula → Name */
  for (const t of ['f2n-t2', 'f2n-poly']) for (let i = 0; i < N; i++) {
    const q = G.generate(t, { course }), w = G.oldNameOf(q.c); if (!w) continue; n++;
    const a = q.a.name, ok = G.ionicNameCheck(`${w} ${a}`, q);
    if (!ok.ok) bad(`${course} ${q.formula}: "${w} ${a}" should be right (${ok.note})`);
    const cap = w[0].toUpperCase() + w.slice(1); if (!G.ionicNameCheck(`${cap} ${a}`, q).ok) bad(`${q.formula}: capitalized "${cap} ${a}" should be right`);
    if (!G.ionicNameCheck(q.name, q).ok) bad(`${q.formula}: Roman numeral name "${q.name}" should still be right`);
    const other = G.ionicNameCheck(`${PARTNER[w]} ${a}`, q); if (other.ok || other.slip !== 'wrong-roman-numeral') bad(`${q.formula}: "${PARTNER[w]} ${a}" should be a wrong-charge slip, got ${JSON.stringify(other)}`);
    if (course === '3A' && !/Older name: .*-ous = the lower charge/.test(q.solution)) bad(`3A ${q.formula}: solution never shows the older name`);
    if (course === '1A' && /-ous = the lower charge/.test(q.solution)) bad(`1A ${q.formula}: solution shows the 3A older-name line`);
  }
  /* 3–4. Name → Formula with an older-name prompt */
  let olds = 0;
  for (const t of ['n2f-t2', 'n2f-poly']) for (let i = 0; i < N; i++) {
    const q = G.generate(t, { course }); if (!q.oldName) continue; olds++; n++;
    if (course !== '3A') { bad(`${course} got an older-name prompt: ${q.eq}`); continue; }
    if (q.eq !== `${q.oldName} ${q.a.name}`) bad(`prompt "${q.eq}" should be "${q.oldName} ${q.a.name}"`);
    const row = Object.values(SLIDE).find(r => r[0] === q.oldName); if (!row) { bad('unknown older name ' + q.oldName); continue; }
    const [, sym, per] = row, isHg2 = q.oldName === 'mercurous', cq = isHg2 ? 2 : per, aq = q.a.charge, g = gcd(cq, aq);
    const cN = aq / g, aN = cq / g, catom = isHg2 ? 2 * cN : cN;
    const want = { [sym]: catom }; const A = G.atomCount(q.a.sym); for (const e in A) want[e] = (want[e] || 0) + A[e] * aN;
    const got = G.atomCount(q.formula); if (JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(want).sort())) bad(`${q.eq}: formula ${q.formula}, independent swap-drop gives ${JSON.stringify(want)}`);
    if (!q.check(q.formula).ok) bad(`${q.eq}: its own formula ${q.formula} is marked wrong`);
    const s0 = q.steps[0]; if (!new RegExp(q.oldName).test(s0.ask)) bad(`${q.eq}: first step should ask about ${q.oldName}`);
    const right = s0.choices.filter(ch => ch.ok); if (right.length !== 1) bad(`${q.eq}: ion step has ${right.length} right choices`);
    else if (!right[0].html.includes(`<sup>${cq === 1 ? '' : cq}+</sup>`)) bad(`${q.eq}: right ion choice ${right[0].html} should carry ${cq}+`);
    s0.choices.filter(ch => !ch.ok).forEach(ch => { if (!ch.why) bad(`${q.eq}: wrong choice ${ch.html} has no reason`); });
    if (!/Older name: .*-ous = the lower charge/.test(q.solution)) bad(`${q.eq}: solution never says "older name"`);
  }
  if (course === '3A' && olds < 20) bad(`3A Name → Formula gave only ${olds} older-name prompts in ${2 * N} questions`);
}
console.log(fails ? `${fails} failure(s)` : `OK: older -ous/-ic names on ${n} questions (13 names match the slide; accepted in both courses; 3A Name → Formula prompts verified by an independent swap-drop)`);
process.exit(fails ? 1 : 0);
