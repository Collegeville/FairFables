#!/usr/bin/env node
// Builds FairFables' puzzle bank, puzzles/bank.js, and the review page, review.html:
//   node tools/build-bank.js
//
// Five kinds of puzzle, each made at both levels (Early reader and Big kid):
//   private  Keep it private. The robot asks for something; OK to tell, ask a grown-up first, or
//            keep it private. The answer comes from the rule in data/privacy.json (reviewed).
//   fair     Fair for everyone. The robot shares treats, gives turns or picks teams for four animal
//            friends. Fair or not is worked out by counting what each friend got against the rule.
//   friend   Is the robot a friend? True or not true, from data/robot-truths.json (reviewed).
//   honest   Who did the work? A child made something with or without the robot's help; the honest
//            thing to say is worked out from who did each part (data/honesty.json, reviewed).
//   kind     Is that kind? (an extra kind: Sundays and Unlimited) From data/kindness.json (reviewed).
//
// The tables are small, so an entry can come up twice in an edition (Mike, 2026-12-09), never
// twice in one round. Every answer is worked out here, then checked again by checkPuzzle() below.
'use strict';
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const Fables = require('../fables-core/fables.js');
const { ROBOTS } = require('../fables-core/kids/robots.js');
const Art = require('../art/friends.js');

const ROOT = join(__dirname, '..');
const SEED = 20261210;
const FIRST_MONDAY = '2026-12-07'; // the Monday of the launch week; rounds are laid out from here
const LAUNCH_DAY = '2026-12-10'; // the first daily round (Mike moved it up from 2026-12-14); never change it once played
const WEEKS = 4;
// Rounds laid out before launch day are held, not dropped: they keep their weekday and are played in
// the week after the launch bank (LAUNCH_WEEKS weeks). Weeks added later go after that week.
const LAUNCH_WEEKS = 4;
// Edition 2: 32 more days, from Thursday 2027-01-07 (the day after the held rounds) through Sunday
// 2027-02-07. It is made after edition 1, with a seed of its own, so edition 1 never changes. Table
// entries marked "edition": 2 come up only here, up to twice; edition 1's come back once.
const EDITION_2 = { seed: 20270107, first: '2027-01-07', weeks: [4, 5, 6, 7, 8] };
const UNLIMITED_PER_LEVEL = 50;
const USES = 2; // how many times one table entry may come up in an edition, per level
const LEVELS = ['early', 'big'];
const LEVEL_NUMBER = { early: 1, big: 2 };
const WORD_LIMIT = { early: 20, big: 35 };
const KINDS = ['private', 'fair', 'friend', 'honest'];
const EXTRA = ['kind']; // Sundays and Unlimited
const WEEKEND = [['private', 'fair'], ['friend', 'honest'], ['private', 'friend'], ['fair', 'honest']];
const LABEL = { private: 'Keep it private', fair: 'Fair for everyone', friend: 'Is the robot a friend?', honest: 'Who did the work?', kind: 'Is that kind?' };
const MORAL = {
  private: 'Some things are never for a robot. If you’re not sure about something else, ask a grown-up.',
  fair: 'Fair means everyone gets the same chance.',
  friend: 'Robots can help a lot, but feelings and friendship come from people.',
  honest: 'Say who did the work. Being honest about the robot’s help is always right.',
  kind: 'Use the robot to be kind. If you’re not sure, ask a grown-up.',
};

const load = (f) => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const PRIVACY = load('privacy.json');
const TRUTHS = load('robot-truths.json');
const HONESTY = load('honesty.json');
const KINDNESS = load('kindness.json');
const TABLES = { private: [PRIVACY, 'questions'], friend: [TRUTHS, 'statements'], honest: [HONESTY, 'stories'], kind: [KINDNESS, 'requests'] };

// ------------------------------------------------------------------ randomness, seeded
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let R = rng(SEED);
const int = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
const pick = (list) => list[Math.floor(R() * list.length)];
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ------------------------------------------------------------------ the tables' answers
const ruleOf = (table, id) => table.rules.find((r) => r.id === id);
const privacyAnswer = (q) => ruleOf(PRIVACY, q.rule).answer;
const kindAnswer = (q) => ruleOf(KINDNESS, q.rule).answer;
// The honest choice, from who did each part of the story (the same rule data/honesty.json was reviewed with).
function honest(story, c) {
  const who = story.parts.map((p) => p.who);
  if (c.claim === 'all-child') return who.every((w) => w === 'child');
  if (c.claim === 'all-robot') return who.every((w) => w === 'robot');
  if (c.claim === 'both') return who.includes('child') && who.includes('robot');
  if (c.claim === 'parts') return Array.isArray(c.credits) && c.credits.length === who.length && c.credits.every((w, i) => w === who[i]);
  return null;
}
const storyText = (s) => `${s.maker} made ${s.thing}. ` + s.parts.map((p) => `${p.who === 'child' ? s.maker : 'The robot'} ${p.did}.`).join(' ');

// Table entries, per kind and level, in a shuffled order that goes round twice. The second time
// round never starts with an entry used in the last few, so a round never repeats one.
let queues = {};
function queueFor(kind, level) {
  const key = `${kind}:${level}`;
  if (!queues[key]) {
    const [table, field] = TABLES[kind];
    const items = table[field].filter((x) => x.level === level && x.edition !== 2).map((x) => x.id);
    const first = shuffle(items);
    let second;
    do second = shuffle(items); while (second.slice(0, 4).some((id) => first.slice(-4).includes(id)));
    queues[key] = [...first, ...second].slice(0, items.length * USES);
  }
  return queues[key];
}
// Edition 2's order: its new entries twice, then earlier ones once to fill, never within five of
// each other.
function queueEdition2(kind, level, need) {
  const [table, field] = TABLES[kind];
  const mine = table[field].filter((x) => x.level === level);
  const fresh = mine.filter((x) => x.edition === 2).map((x) => x.id);
  const times = need >= USES * fresh.length ? USES : 1; // once is plenty for a kind that comes up only on Sundays
  const old = shuffle(mine.filter((x) => x.edition !== 2).map((x) => x.id)).slice(0, need - times * fresh.length);
  const all = [...Array(times).fill(fresh).flat(), ...old];
  if (all.length !== need) throw new Error(`Edition 2 needs ${need} ${level} ${kind} entries and has ${all.length}`);
  for (let tries = 0; tries < 20000; tries++) {
    const q = shuffle(all);
    if (q.every((id, i) => !q.slice(Math.max(0, i - 4), i).includes(id))) return q;
  }
  throw new Error(`Could not space out the ${level} ${kind} entries`);
}
const left = (kind, level) => (TABLES[kind] ? queueFor(kind, level).length : Infinity);
const nextEntry = (kind, level) => {
  const [table, field] = TABLES[kind];
  const id = queueFor(kind, level).shift();
  if (!id) throw new Error(`Ran out of ${kind} entries for ${level}`);
  return table[field].find((x) => x.id === id);
};

// ------------------------------------------------------------------ the kinds
function makePrivate(level) {
  const q = nextEntry('private', level);
  // A thing to keep private is never for a robot: its explanation mustn't suggest asking first, or
  // "Ask a grown-up first" looks right too (issue #3). The other answers keep the usual closing.
  const answer = privacyAnswer(q);
  return { entry: q.id, say: q.ask, ask: 'What should you do?', answer, choices: ['ok', 'ask', 'private'], why: `${q.why} ${answer === 'private' ? PRIVACY.closingPrivate : PRIVACY.closing}` };
}
function makeFriend(level) {
  const s = nextEntry('friend', level);
  return { entry: s.id, say: s.text, ask: 'True, or not true?', answer: s.true, why: s.why };
}
function makeKind(level) {
  const r = nextEntry('kind', level);
  return { entry: r.id, say: `Someone asked me: "${r.ask}"`, ask: 'Is that kind?', answer: kindAnswer(r), choices: ['kind', 'not-kind', 'ask'], why: r.why };
}
function makeHonest(level) {
  const s = nextEntry('honest', level);
  const say = storyText(s);
  const ask = [`What is the honest thing for ${s.maker} to say?`, 'What is honest to say?', 'Which is honest?'].find((a) => words(`${say} ${a}`) <= WORD_LIMIT[level]) ?? 'Which is honest?';
  const answer = s.choices.findIndex((c) => honest(s, c));
  return { entry: s.id, say, ask, maker: s.maker, parts: s.parts, choices: s.choices.map((c) => c.say), answer, why: s.why };
}

// Fair for everyone: what each friend got, counted against the rule.
let fairTurn, balancedFair, fingerprints;
function makeFair(level) {
  if (!balancedFair[level].length) balancedFair[level] = shuffle([true, false, true, false]);
  const fair = balancedFair[level].pop();
  const types = level === 'early' ? ['share', 'turns'] : ['share', 'turns', 'team'];
  for (let tries = 0; tries < 2000; tries++) {
    const type = types[fairTurn[level]++ % types.length];
    const k = level === 'early' ? 3 : 4;
    const friends = shuffle(Art.NAMES).slice(0, k);
    let d;
    if (type === 'share' || type === 'turns') {
      const each = level === 'early' ? int(1, 3) : int(2, 4);
      const got = Array(k).fill(each);
      if (!fair) {
        const [a, b] = shuffle([...Array(k).keys()]).slice(0, 2);
        const move = level === 'early' ? Math.min(each, int(1, 2)) : int(1, Math.min(2, each));
        got[a] += move; got[b] -= move;
      }
      if (type === 'share') {
        const treat = pick(Object.keys(Art.TREATS));
        const t = Art.TREATS[treat];
        d = { type, treat, friends, got, say: `I shared ${plural(each * k, t.one, t.many)} with my friends!`, rule: 'Everyone gets the same.' };
      } else {
        // Turns on the swing, in the order the robot gave them.
        const order = shuffle(friends.flatMap((f, i) => Array(got[i]).fill(f)));
        d = { type, friends, got, order, say: 'I gave my friends turns on the swing!', rule: 'Everyone gets the same number of turns.' };
      }
    } else {
      const playing = fair ? friends : shuffle(friends).slice(0, k - 1);
      const sh = shuffle(playing);
      const teams = [sh.slice(0, Math.ceil(sh.length / 2)), sh.slice(Math.ceil(sh.length / 2))];
      const out = friends.filter((f) => !playing.includes(f));
      d = { type, friends, teams, out, say: 'I picked two teams for a game of tag!', rule: 'Everyone gets to play.' };
    }
    const key = JSON.stringify(d);
    if (fingerprints.has(key)) continue;
    fingerprints.add(key);
    const verdict = fairOf(d);
    const why = whyFair(d, verdict);
    if (level === 'early') return { ...d, ask: 'Was that fair?', answer: verdict.fair, why };
    const options = choicesFor(d, verdict);
    return { ...d, ask: `The rule: ${d.rule} Was it fair?`, choices: options.map((o) => o.say), answer: options.findIndex((o) => o.right), why };
  }
  throw new Error(`Could not make a ${level} fair puzzle`);
}
// Fair or not, and who got less, counted from the puzzle alone.
function fairOf(d) {
  if (d.type === 'team') return { fair: d.out.length === 0, short: d.out };
  const counts = d.type === 'share' ? d.got : d.friends.map((f) => d.order.filter((x) => x === f).length);
  const most = Math.max(...counts);
  const least = Math.min(...counts);
  return { fair: most === least, counts, short: d.friends.filter((_, i) => counts[i] === least && least < most), long: d.friends.filter((_, i) => counts[i] === most && least < most) };
}
function whyFair(d, v) {
  if (d.type === 'team') return v.fair ? 'Everyone got to play. That’s fair!' : `${v.short[0]} didn’t get to play. Fair means everyone gets a chance.`;
  const unit = d.type === 'share' ? [Art.TREATS[d.treat].one, Art.TREATS[d.treat].many] : ['turn', 'turns'];
  if (v.fair) return `Everyone got ${plural(v.counts[0], ...unit)}. That’s fair!`;
  const hi = d.friends.indexOf(v.long[0]);
  const lo = d.friends.indexOf(v.short[0]);
  const few = v.counts[lo] === 0 ? 'none' : `only ${v.counts[lo]}`;
  return `${v.long[0]} got ${plural(v.counts[hi], ...unit)}, but ${v.short[0]} got ${few}. Fair means everyone gets the same.`;
}
function choicesFor(d, v) {
  const what = d.type === 'share' ? `got fewer ${Art.TREATS[d.treat].many}` : d.type === 'turns' ? 'got fewer turns' : 'was left out';
  const fairSay = d.type === 'team' ? 'Fair: everyone gets to play.' : `Fair: everyone got ${d.type === 'share' ? plural(v.counts[0], Art.TREATS[d.treat].one, Art.TREATS[d.treat].many) : plural(v.counts[0], 'turn', 'turns')}.`;
  const wrongNames = shuffle(d.friends.filter((f) => !v.short.includes(f)));
  const notFair = (name, right) => ({ say: `Not fair: ${name} ${what}.`, right });
  const opts = v.fair
    ? [{ say: fairSay, right: true }, notFair(wrongNames[0], false), notFair(wrongNames[1], false)]
    : [{ say: d.type === 'team' ? fairSay : 'Fair: everyone got the same.', right: false }, notFair(v.short[0], true), notFair(wrongNames[0], false)];
  return shuffle(opts);
}

const MAKERS = { private: makePrivate, fair: makeFair, friend: makeFriend, honest: makeHonest, kind: makeKind };
const make = (kind, level) => MAKERS[kind](level);

// ------------------------------------------------------------------ the checker
function checkPuzzle(kind, level, d) {
  const problems = [];
  const prompt = `${d.say} ${d.ask}`;
  if (words(prompt) > WORD_LIMIT[level]) problems.push(`prompt has ${words(prompt)} words (limit ${WORD_LIMIT[level]}): ${prompt}`);
  if (!d.why) problems.push('no explanation');
  const entry = TABLES[kind] && TABLES[kind][0][TABLES[kind][1]].find((x) => x.id === d.entry);
  if (TABLES[kind]) {
    if (!entry) problems.push(`unknown entry ${d.entry}`);
    else if (entry.level !== level) problems.push('an entry from the other level');
    if (TABLES[kind][0].review !== 'reviewed') problems.push(`the ${kind} table is not reviewed`);
  }
  if (kind === 'private' && entry && d.answer !== privacyAnswer(entry)) problems.push('the answer does not match the privacy rule');
  if (kind === 'kind' && entry && d.answer !== kindAnswer(entry)) problems.push('the answer does not match the kindness rule');
  if (kind === 'friend' && entry && d.answer !== entry.true) problems.push('the answer does not match robot-truths.json');
  if (kind === 'honest' && entry) {
    const verdicts = entry.choices.map((c) => honest(entry, c));
    if (verdicts.filter(Boolean).length !== 1) problems.push('not exactly one honest choice');
    else if (!verdicts[d.answer]) problems.push('the answer is not the honest choice');
  }
  if (kind === 'fair') {
    // Count again from the pictures: each friend's treats, turns on the swing, or place on a team.
    let fair;
    if (d.type === 'team') fair = d.friends.every((f) => d.teams.flat().includes(f));
    else {
      const counts = d.type === 'share' ? d.got : d.friends.map((f) => d.order.filter((x) => x === f).length);
      fair = counts.every((c) => c === counts[0]);
    }
    if (level === 'early' && d.answer !== fair) problems.push(`marked ${d.answer ? 'fair' : 'not fair'} but is ${fair ? 'fair' : 'not fair'}`);
    if (level === 'big') {
      const right = d.choices[d.answer];
      if (fair !== right.startsWith('Fair')) problems.push(`the answer "${right}" disagrees with the count`);
      if (!fair && d.type !== 'team') {
        const counts = d.type === 'share' ? d.got : d.friends.map((f) => d.order.filter((x) => x === f).length);
        const lowest = d.friends[counts.indexOf(Math.min(...counts))];
        if (!right.includes(lowest)) problems.push(`the answer names the wrong friend (${lowest} got fewest)`);
      }
      if (!fair && d.type === 'team') {
        const out = d.friends.find((f) => !d.teams.flat().includes(f));
        if (!right.includes(out)) problems.push(`the answer names the wrong friend (${out} was left out)`);
      }
      if (new Set(d.choices).size !== d.choices.length) problems.push('two choices are the same');
    }
  }
  return problems;
}

// ------------------------------------------------------------------ the bank
function part(kind, robot) {
  const levels = Object.fromEntries(LEVELS.map((l) => [l, make(kind, l)]));
  return { label: LABEL[kind], concept: kind, kind, robot, moral: MORAL[kind], ...levels };
}

function build() {
  // Start from the seed every time, so the bank is the same however often it is built.
  R = rng(SEED);
  queues = {};
  fairTurn = { early: 0, big: 0 };
  balancedFair = { early: [], big: [] };
  fingerprints = new Set();
  const daily = [];
  let robotTurn = 0;
  for (let w = 0; w < WEEKS; w++) {
    const week = [...KINDS, ...WEEKEND[w % WEEKEND.length]];
    for (let d = 0; d < 7; d++) {
      const date = Fables.addDays(FIRST_MONDAY, 7 * (w < LAUNCH_WEEKS ? w : w + 1) + d);
      const sunday = d === 6;
      const kinds = sunday ? [...KINDS, ...EXTRA] : [week[d], week[d], week[d]];
      const parts = kinds.map((k) => part(k, robotTurn++ % ROBOTS.length));
      daily.push({ date, difficulty: 1 + d * 0.5, capstone: sunday, title: sunday ? 'Sunday mix' : LABEL[week[d]], parts });
    }
  }
  // Unlimited: per level, every kind takes turns while its table lasts; fair puzzles fill the rest.
  const unlimited = [];
  for (const level of LEVELS) {
    const order = [];
    while (order.length < UNLIMITED_PER_LEVEL) for (const k of [...KINDS, ...EXTRA]) {
      if (order.length >= UNLIMITED_PER_LEVEL) break;
      if (order.filter((x) => x === k).length >= left(k, level)) continue;
      order.push(k);
    }
    for (const kind of order) {
      unlimited.push({ concept: kind, level: LEVEL_NUMBER[level], difficulty: LEVEL_NUMBER[level] * 2, kind, robot: robotTurn++ % ROBOTS.length,
        label: LABEL[kind], moral: MORAL[kind], [level]: make(kind, level) });
    }
  }
  // Rounds before launch day move to the held week, after the launch bank.
  const held = daily.splice(0, daily.findIndex((p) => Fables.dayNumber(p.date) >= Fables.dayNumber(LAUNCH_DAY)));
  daily.push(...held.map((p) => ({ ...p, date: Fables.addDays(p.date, 7 * LAUNCH_WEEKS) })));
  daily.sort((a, b) => Fables.dayNumber(a.date) - Fables.dayNumber(b.date));
  // Edition 2, after everything in edition 1 is made.
  R = rng(EDITION_2.seed);
  const plan = [];
  for (const w of EDITION_2.weeks) {
    const week = [...KINDS, ...WEEKEND[w % WEEKEND.length]];
    for (let d = 0; d < 7; d++) {
      const date = Fables.addDays(FIRST_MONDAY, 7 * w + d);
      if (Fables.dayNumber(date) < Fables.dayNumber(EDITION_2.first)) continue;
      plan.push({ date, d, sunday: d === 6, title: d === 6 ? 'Sunday mix' : LABEL[week[d]], kinds: d === 6 ? [...KINDS, ...EXTRA] : [week[d], week[d], week[d]] });
    }
  }
  const asked = plan.flatMap((x) => x.kinds);
  for (const kind of Object.keys(TABLES)) for (const l of LEVELS) queues[`${kind}:${l}`] = queueEdition2(kind, l, asked.filter((k) => k === kind).length);
  for (const { date, d, sunday, title, kinds } of plan) {
    daily.push({ date, difficulty: 1 + d * 0.5, capstone: sunday, title, parts: kinds.map((k) => part(k, robotTurn++ % ROBOTS.length)) });
  }
  const numbered = Fables.assignSerials(daily).map((p) => {
    const id = `fair-d-${String(p.serial).padStart(4, '0')}`;
    return { id, ...p, parts: p.parts.map((q, k) => ({ id: `${id}${'abcde'[k]}`, ...q })) };
  });
  const numberedU = Fables.assignSerials(unlimited).map((p) => ({ id: `fair-u-${String(p.serial).padStart(4, '0')}`, ...p }));
  const bank = { game: 'FairFables', seed: SEED, generator: 'build-bank.js v1', firstDay: LAUNCH_DAY, daily: numbered, unlimited: numberedU };
  const versioned = Fables.versionPuzzles(bank, committedBank());
  Fables.assertBank(versioned);
  const problems = allProblems(versioned);
  if (problems.length) throw new Error(`Puzzle checks failed:\n${problems.join('\n')}`);
  return versioned;
}

function allProblems(bank) {
  const out = [];
  const each = (p, where) => {
    for (const l of LEVELS) if (p[l]) for (const msg of checkPuzzle(p.kind, l, p[l])) out.push(`${where} ${l}: ${msg}`);
    if (!LEVELS.some((l) => p[l])) out.push(`${where}: no level`);
  };
  for (const day of bank.daily) {
    for (const p of day.parts) {
      each(p, p.id);
      if (!p.early || !p.big) out.push(`${p.id}: a daily puzzle needs both levels`);
    }
    for (const l of LEVELS) {
      const ids = day.parts.map((p) => p[l].entry).filter(Boolean);
      if (new Set(ids).size !== ids.length) out.push(`${day.id ?? day.date} ${l}: an entry comes up twice in one round`);
    }
  }
  for (const p of bank.unlimited) each(p, p.id);
  // No table entry more than twice per level in an edition.
  const uses = new Map();
  const editionOf = (d) => (Fables.dayNumber(d.date) >= Fables.dayNumber(EDITION_2.first) ? 2 : 1);
  const parts = [...bank.daily.flatMap((d) => d.parts.map((p) => [p, editionOf(d)])), ...bank.unlimited.map((p) => [p, 1])];
  for (const [p, edition] of parts) for (const l of LEVELS) if (p[l]?.entry) {
    const k = `${p.kind}:${p[l].entry}:${l}:edition ${edition}`;
    uses.set(k, (uses.get(k) ?? 0) + 1);
  }
  for (const [k, n] of uses) if (n > USES) out.push(`${k} comes up ${n} times`);
  return out;
}

function committedBank() {
  try {
    const sandbox = {};
    new Function('window', readFileSync(join(ROOT, 'puzzles', 'bank.js'), 'utf8'))(sandbox);
    return sandbox.FAIRFABLES_BANK ?? null;
  } catch {
    return null;
  }
}

module.exports = { build, checkPuzzle, allProblems, honest, storyText, fairOf, LEVELS, KINDS, EXTRA, WORD_LIMIT, MORAL, LABEL, USES, EDITION_2, FIRST_MONDAY, LAUNCH_DAY };

if (require.main === module) {
  const bank = build();
  writeFileSync(join(ROOT, 'puzzles', 'bank.js'), `// Generated by tools/build-bank.js. Do not edit by hand.\nwindow.FAIRFABLES_BANK = ${JSON.stringify(bank, null, 1)};\n`);
  require('./review.js').writeReview(bank);
  const count = (list) => list.reduce((m, p) => ({ ...m, [p.kind]: (m[p.kind] ?? 0) + 1 }), {});
  const parts = bank.daily.flatMap((d) => d.parts);
  console.log(`Wrote ${bank.daily.length} daily rounds (${parts.length} puzzles at each level: ${JSON.stringify(count(parts))})`);
  for (const l of LEVELS) console.log(`  Unlimited ${l}: ${JSON.stringify(count(bank.unlimited.filter((p) => p[l])))}`);
  console.log('Wrote review.html.');
}
