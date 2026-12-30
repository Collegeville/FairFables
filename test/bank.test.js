'use strict';
// Table answers in FairFables come from the reviewed files in data/; fair-for-everyone answers are
// worked out by counting. The checker in tools/build-bank.js works every answer out again. These
// tests rebuild the bank, confirm the committed file matches, and hold the promises the game makes
// to children and their grown-ups.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync, mkdtempSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const Fables = require('../fables-core/fables.js');
const { build, allProblems, checkPuzzle, honest, fairOf, KINDS, EXTRA, WORD_LIMIT, USES, EDITION_2 } = require('../tools/build-bank.js');
const { buildSite, loadBank } = require('../tools/build-site.js');

const ROOT = join(__dirname, '..');
const data = (f) => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const unversioned = (list) => list.map(({ puzzleVersion, ...p }) => p);
const committed = loadBank();
const dailyParts = committed.daily.flatMap((d) => d.parts);
const everyLevel = [...dailyParts, ...committed.unlimited].flatMap((p) => ['early', 'big'].filter((l) => p[l]).map((l) => ({ p, l, d: p[l] })));
const ofKind = (k) => everyLevel.filter(({ p }) => p.kind === k);

test('the committed bank is exactly what the builder makes', () => {
  assert.deepEqual(committed, JSON.parse(JSON.stringify(build())));
});

test('the bank passes the core checks, with four weeks of rounds and 40 Unlimited a level', () => {
  assert.deepEqual(Fables.validateBank(committed), { ok: true, errors: [] });
  assert.ok(committed.daily.length >= 28, 'four weeks of daily rounds, the three before launch held to the week after');
  assert.equal(committed.daily[0].date, '2026-12-10', 'daily rounds start on launch day, a Thursday');
  for (const l of [1, 2]) assert.ok(committed.unlimited.filter((p) => p.level === l).length >= 40, `level ${l}`);
});

test('every answer is worked out again by the checker, and none disagrees', () => {
  assert.deepEqual(allProblems(committed), []);
});

test('a round is three puzzles of one kind, and Sunday mixes all five', () => {
  committed.daily.forEach((day) => {
    const i = (Fables.weekday(day.date) + 6) % 7; // Monday 0 to Sunday 6
    const kinds = day.parts.map((p) => p.kind);
    if (i % 7 === 6) assert.deepEqual(kinds, [...KINDS, ...EXTRA], day.id);
    else {
      assert.equal(kinds.length, 3, day.id);
      assert.equal(new Set(kinds).size, 1, day.id);
      if (i % 7 < 4) assert.equal(kinds[0], KINDS[i % 7], `${day.id}: Monday to Thursday go in order`);
    }
    for (const p of day.parts) assert.ok(p.early && p.big, `${p.id} is built at both levels`);
  });
  assert.ok(committed.unlimited.some((p) => p.kind === 'kind'), 'the extra kind is in Unlimited');
});

test('only reviewed data is used, and every table entry comes from its level', () => {
  for (const f of ['privacy.json', 'kindness.json', 'robot-truths.json', 'honesty.json']) assert.equal(data(f).review, 'reviewed', f);
  for (const { p, l, d } of everyLevel) if (p.kind !== 'fair') assert.ok(d.entry, `${p.id} names its entry`);
});

test('a table entry comes up at most twice per level in an edition, and never twice in one round', () => {
  assert.equal(USES, 2);
  const uses = new Map();
  const second = new Set(committed.daily.filter((d) => d.date >= EDITION_2.first).flatMap((d) => d.parts.map((p) => p.id)));
  for (const { p, l, d } of everyLevel) if (d.entry) {
    const k = `${p.kind}:${l}:${d.entry}:${second.has(p.id) ? 2 : 1}`;
    uses.set(k, (uses.get(k) ?? 0) + 1);
  }
  for (const [k, n] of uses) assert.ok(n <= 2, `${k} ${n} times`);
  for (const day of committed.daily) for (const l of ['early', 'big']) {
    const ids = day.parts.map((p) => p[l].entry).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, `${day.id} ${l}`);
  }
});

test('privacy and kindness answers follow the reviewed rules', () => {
  const privacy = data('privacy.json');
  const kindness = data('kindness.json');
  for (const { p, d } of ofKind('private')) {
    const q = privacy.questions.find((x) => x.id === d.entry);
    assert.equal(d.answer, privacy.rules.find((r) => r.id === q.rule).answer, p.id);
    // Something to keep private is never for a robot, so its explanation doesn't suggest asking first
    // (that made "Ask a grown-up first" look right too: issue #3); the others close as usual.
    const closing = d.answer === 'private' ? privacy.closingPrivate : privacy.closing;
    assert.ok(d.why.endsWith(closing), `${p.id} ends with "${closing}"`);
    if (d.answer === 'private') assert.ok(!/when in doubt/i.test(d.why), `${p.id} doesn't say "when in doubt"`);
  }
  for (const { p, d } of ofKind('kind')) {
    const q = kindness.requests.find((x) => x.id === d.entry);
    assert.equal(d.answer, kindness.rules.find((r) => r.id === q.rule).answer, p.id);
  }
});

test('every honest story has exactly one honest choice, and it is the answer', () => {
  for (const { p, d } of ofKind('honest')) {
    const story = data('honesty.json').stories.find((s) => s.id === d.entry);
    const verdicts = story.choices.map((c) => honest(story, c));
    assert.equal(verdicts.filter(Boolean).length, 1, p.id);
    assert.equal(verdicts.indexOf(true), d.answer, p.id);
  }
  const story = { parts: [{ who: 'child' }, { who: 'robot' }] };
  assert.equal(honest(story, { claim: 'all-child' }), false);
  assert.equal(honest(story, { claim: 'both' }), true);
  assert.equal(honest(story, { claim: 'parts', credits: ['robot', 'child'] }), false);
});

test('every fair puzzle is counted again: fair when everyone got the same, or everyone plays', () => {
  for (const { p, l, d } of ofKind('fair')) {
    const { fair } = fairOf(d);
    if (l === 'early') assert.equal(d.answer, fair, p.id);
    else assert.equal(d.choices[d.answer].startsWith('Fair'), fair, p.id);
  }
  const fairs = ofKind('fair').map(({ l, d }) => (l === 'early' ? d.answer : d.choices[d.answer].startsWith('Fair')));
  const share = fairs.filter(Boolean).length / fairs.length;
  assert.ok(share > 0.35 && share < 0.65, `fair and not fair come up about as often (${share})`);
  assert.equal(fairOf({ type: 'turns', friends: ['Fox', 'Owl'], order: ['Fox', 'Owl', 'Fox'] }).fair, false);
});

test('every prompt fits its level: at most 20 words for Early reader, 35 for Big kid', () => {
  assert.deepEqual(WORD_LIMIT, { early: 20, big: 35 });
  for (const { p, l, d } of everyLevel) {
    const n = `${d.say} ${d.ask}`.split(/\s+/).filter(Boolean).length;
    assert.ok(n <= WORD_LIMIT[l], `${p.id} ${l}: ${n} words`);
  }
  assert.deepEqual(checkPuzzle('friend', 'early', { ...ofKind('friend')[0].d, say: 'word '.repeat(30) }).length, 1);
});

test('stars are for playing: the game turns on effort and never times or scores a child', () => {
  const game = readFileSync(join(ROOT, 'game.js'), 'utf8');
  assert.match(game, /effort:\s*true/);
  assert.match(game, /maxAttempts:\s*2/);
});

test('nothing is sent anywhere: no fonts, trackers or other hosts in the page', () => {
  for (const f of ['index.html', 'grown-ups.html', 'game.js', 'game.css']) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    assert.doesNotMatch(text, /fonts\.googleapis|fonts\.gstatic|google-analytics|googletagmanager/, f);
    assert.doesNotMatch(text, /\bfetch\(|XMLHttpRequest|sendBeacon/, f);
  }
});

test('the published site holds only daily puzzles through today', () => {
  const out = mkdtempSync(join(tmpdir(), 'fairfables-'));
  try {
    const tenth = Fables.addDays(committed.firstDay, 9);
    const r = buildSite(tenth, out);
    assert.equal(r.daily, 10);
    const sandbox = {};
    new Function('window', readFileSync(join(out, 'puzzles', 'bank.js'), 'utf8'))(sandbox);
    assert.equal(sandbox.FAIRFABLES_BANK.daily.at(-1).date, tenth);
    for (const f of ['index.html', 'grown-ups.html', 'fables-core/kids/kit.js', 'art/friends.js', 'icons/icon.svg'])
      assert.ok(existsSync(join(out, f)), `${f} is published`);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('extending the bank never changes a puzzle that already exists', { skip: !existsSync(join(__dirname, 'fixtures', 'bank-v1.json')) && 'not pinned until the first publish' }, () => {
  const v1 = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'bank-v1.json'), 'utf8'));
  assert.deepEqual(unversioned(committed.daily.slice(0, v1.daily.length)), v1.daily);
  assert.deepEqual(unversioned(committed.unlimited.slice(0, v1.unlimited.length)), v1.unlimited);
});

test('the vendored core matches its VERSION', () => {
  assert.equal(Fables.VERSION, readFileSync(join(ROOT, 'fables-core', 'VERSION'), 'utf8').trim());
});
