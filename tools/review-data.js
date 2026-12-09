#!/usr/bin/env node
// Checks the reviewed data tables in data/ and writes review-data.html, a
// self-contained page for reading them (open it by double-clicking).
//   node tools/review-data.js
// The same script is used in CatchFables and FairFables; it handles
// whichever tables the repo has. It stops with an error if a check fails.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const load = f => { const p = path.join(root, 'data', f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
const LIMIT = { early: 20, big: 35 }; // words in a prompt, by level
const LEVEL = { early: 'Early reader', big: 'Big kid' };
const problems = [];
const fail = (file, id, msg) => problems.push(`${file} ${id}: ${msg}`);
const words = s => s.split(/\s+/).filter(Boolean).length;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function common(file, data, items, prompt, needWhy = true) {
  if (!data.review || !('reviewed_by' in data)) fail(file, '-', 'needs review and reviewed_by');
  const seen = new Set();
  for (const it of items) {
    if (!it.id || seen.has(it.id)) fail(file, it.id, 'missing or repeated id');
    seen.add(it.id);
    if (!LEVEL[it.level]) fail(file, it.id, 'level must be early or big');
    const p = prompt(it);
    if (words(p) > LIMIT[it.level]) fail(file, it.id, `prompt has ${words(p)} words; the ${LEVEL[it.level]} limit is ${LIMIT[it.level]}`);
    if (needWhy && !it.why) fail(file, it.id, 'missing why');
  }
}
function source(file, it, s) {
  if (!s || !s.name || !/^https:\/\//.test(s.url || '') || !s.says) fail(file, it.id, 'needs a source with name, https url and says');
}
function ruled(file, data, items) {
  const rules = new Map(data.rules.map(r => [r.id, r]));
  for (const r of data.rules) if (!data.answers[r.answer]) fail(file, r.id, `rule answer ${r.answer} is not one of the answers`);
  for (const it of items) {
    if (!rules.has(it.rule)) fail(file, it.id, `unknown rule ${it.rule}`);
    if ('answer' in it) fail(file, it.id, 'the answer comes from the rule; do not set it on the question');
  }
  return rules;
}
const honest = (story, c) => {
  const who = story.parts.map(p => p.who);
  if (c.claim === 'all-child') return who.every(w => w === 'child');
  if (c.claim === 'all-robot') return who.every(w => w === 'robot');
  if (c.claim === 'both') return who.includes('child') && who.includes('robot');
  if (c.claim === 'parts') return Array.isArray(c.credits) && c.credits.length === who.length && c.credits.every((w, i) => w === who[i]);
  return null;
};
const storyText = s => `${s.maker} made ${s.thing}. ` + s.parts.map(p => `${p.who === 'child' ? s.maker : 'The robot'} ${p.did}.`).join(' ');

const sections = [];
const counts = [];
const byLevel = items => ['early', 'big'].map(l => `${items.filter(i => i.level === l).length} ${LEVEL[l]}`).join(', ');
const head = (title, data, extra = '') => `<h2>${esc(title)}</h2><p>${esc(data.about)}</p>${extra}<p class="meta">Review: <b>${esc(data.review)}</b>${data.reviewed_by ? ' by ' + esc(data.reviewed_by) : ''}</p>`;
const src = s => `<a href="${esc(s.url)}">${esc(s.name)}</a><br><q>${esc(s.says)}</q>`;
const table = (cols, rows) => `<table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const lvl = l => `<span class="lvl ${l}">${LEVEL[l]}</span>`;

// CatchFables: facts.json
const facts = load('facts.json');
if (facts) {
  const f = 'facts.json';
  common(f, facts, facts.facts, it => it.text);
  for (const it of facts.facts) {
    if (typeof it.real !== 'boolean') fail(f, it.id, 'real must be true or false');
    if (!facts.topics.includes(it.topic)) fail(f, it.id, `topic ${it.topic} is not in the topic list`);
    source(f, it, it.source);
  }
  counts.push(`Real or made-up: ${facts.facts.length} facts (${byLevel(facts.facts)}); ${facts.facts.filter(x => x.real).length} real, ${facts.facts.filter(x => !x.real).length} made-up`);
  sections.push(head('Real or made-up? (data/facts.json)', facts) + ['early', 'big'].map(l => `<h3>${LEVEL[l]}</h3>` + table(['Robot says', 'Answer', 'Explanation', 'Topic', 'Source'],
    facts.facts.filter(x => x.level === l).map(x => `<tr><td>${esc(x.text)}</td><td class="${x.real ? 'yes' : 'no'}">${x.real ? 'Real' : 'Made-up'}</td><td>${esc(x.why)}</td><td>${esc(x.topic)}</td><td>${src(x.source)}</td></tr>`))).join(''));
}

// CatchFables: sizes.json
const sizes = load('sizes.json');
if (sizes) {
  const f = 'sizes.json';
  common(f, sizes, sizes.things, it => it.name, false); // explanations are written from the numbers
  for (const it of sizes.things) {
    for (const k of ['kg', 'm']) if (it[k] !== null && !(it[k] > 0)) fail(f, it.id, `${k} must be a positive number or null`);
    source(f, it, it.source);
  }
  const pairs = dim => { let n = 0; const t = sizes.things.filter(x => x[dim]); for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (Math.max(t[i][dim], t[j][dim]) / Math.min(t[i][dim], t[j][dim]) >= sizes.min_ratio) n++; return n; };
  const fmt = (v, unit) => v === null ? '—' : `${v.toLocaleString('en-US', { maximumSignificantDigits: 3 })} ${unit}`;
  counts.push(`Does that make sense: ${sizes.things.length} things (${byLevel(sizes.things)}); ${pairs('kg')} weight pairs and ${pairs('m')} size pairs at least ${sizes.min_ratio} times apart`);
  sections.push(head('Does that make sense? (data/sizes.json)', sizes, `<p>Pairs usable (at least ${sizes.min_ratio}× apart): <b>${pairs('kg')}</b> by weight, <b>${pairs('m')}</b> by size.</p>`) +
    table(['Thing', 'Level', 'Weight', 'Size (longest side)', 'Source'], [...sizes.things].sort((a, b) => (a.kg ?? a.m) - (b.kg ?? b.m)).map(x =>
      `<tr><td>${esc(x.name)}</td><td>${lvl(x.level)}</td><td class="num">${fmt(x.kg, 'kg')}</td><td class="num">${fmt(x.m, 'm')}</td><td>${src(x.source)}</td></tr>`)));
}

// FairFables: privacy.json and kindness.json (rule tables)
for (const [file, title, key, field] of [['privacy.json', 'Keep it private', 'questions', 'ask'], ['kindness.json', 'Is that kind?', 'requests', 'ask']]) {
  const d = load(file);
  if (!d) continue;
  common(file, d, d[key], it => it[field]);
  const rules = ruled(file, d, d[key]);
  const ans = it => rules.get(it.rule) ? rules.get(it.rule).answer : '?';
  const tally = Object.keys(d.answers).map(a => `${d[key].filter(it => ans(it) === a).length} ${d.answers[a]}`).join(', ');
  counts.push(`${title}: ${d[key].length} (${byLevel(d[key])}); ${tally}`);
  sections.push(head(`${title} (data/${file})`, d, d.closing ? `<p>Every explanation ends with: <b>${esc(d.closing)}</b></p>` : '') +
    '<h3>Rules</h3>' + table(['Rule', 'Answer', 'Used by'], d.rules.map(r => `<tr><td>${esc(r.label)}</td><td class="a-${r.answer}">${esc(d.answers[r.answer])}</td><td class="num">${d[key].filter(it => it.rule === r.id).length}</td></tr>`)) +
    ['early', 'big'].map(l => `<h3>${LEVEL[l]}</h3>` + table(['Robot asks', 'Answer', 'Rule', 'Explanation'],
      d[key].filter(x => x.level === l).map(x => `<tr><td>${esc(x[field])}</td><td class="a-${ans(x)}">${esc(d.answers[ans(x)] || '?')}</td><td>${esc(rules.get(x.rule) ? rules.get(x.rule).label : x.rule)}</td><td>${esc(x.why)}${d.closing ? ' <i>' + esc(d.closing) + '</i>' : ''}</td></tr>`))).join(''));
}

// FairFables: robot-truths.json
const truths = load('robot-truths.json');
if (truths) {
  const f = 'robot-truths.json';
  common(f, truths, truths.statements, it => it.text);
  for (const it of truths.statements) if (typeof it.true !== 'boolean') fail(f, it.id, 'true must be true or false');
  counts.push(`Is the robot a friend?: ${truths.statements.length} (${byLevel(truths.statements)}); ${truths.statements.filter(x => x.true).length} true, ${truths.statements.filter(x => !x.true).length} not true`);
  sections.push(head('Is the robot a friend? (data/robot-truths.json)', truths) + ['early', 'big'].map(l => `<h3>${LEVEL[l]}</h3>` + table(['Statement', 'Answer', 'Explanation'],
    truths.statements.filter(x => x.level === l).map(x => `<tr><td>${esc(x.text)}</td><td class="${x.true ? 'yes' : 'no'}">${x.true ? 'True' : 'Not true'}</td><td>${esc(x.why)}</td></tr>`))).join(''));
}

// FairFables: honesty.json
const honesty = load('honesty.json');
if (honesty) {
  const f = 'honesty.json';
  common(f, honesty, honesty.stories, storyText);
  for (const s of honesty.stories) {
    if (!s.parts.length || s.parts.some(p => !['child', 'robot'].includes(p.who))) fail(f, s.id, 'each part needs who: child or robot');
    const verdicts = s.choices.map(c => honest(s, c));
    if (verdicts.includes(null)) fail(f, s.id, 'unknown claim');
    if (verdicts.filter(Boolean).length !== 1) fail(f, s.id, `needs exactly one honest choice, has ${verdicts.filter(Boolean).length}`);
  }
  counts.push(`Who did the work?: ${honesty.stories.length} stories (${byLevel(honesty.stories)})`);
  sections.push(head('Who did the work? (data/honesty.json)', honesty) + ['early', 'big'].map(l => `<h3>${LEVEL[l]}</h3>` + table(['Story', 'Choices (honest one marked, worked out from the story)', 'Explanation'],
    honesty.stories.filter(x => x.level === l).map(s => `<tr><td>${esc(storyText(s))}</td><td><ul>${s.choices.map(c => `<li class="${honest(s, c) ? 'yes' : ''}">${honest(s, c) ? '✔ ' : ''}${esc(c.say)}</li>`).join('')}</ul></td><td>${esc(s.why)}</td></tr>`))).join(''));
}

if (problems.length) { console.error(problems.join('\n')); console.error(`\n${problems.length} problem(s); review-data.html not written.`); process.exit(1); }

const name = path.basename(root);
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)}: data for review</title>
<style>
:root{color-scheme:light dark;--ink:light-dark(#22324f,#f3f0e6);--bg:light-dark(#fffdf7,#1b2338);--line:light-dark(#d9d3c4,#3a4a6b);--soft:light-dark(#5a6680,#b9c1d6);--yes:light-dark(#1f7a50,#6fd3a0);--no:light-dark(#b3322d,#ff8f88);--ask:light-dark(#8a5a00,#ffc94a)}
body{margin:0 auto;max-width:1100px;padding:24px;font:15px/1.45 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
h1{margin:0 0 4px}h2{margin-top:40px;border-top:2px solid var(--line);padding-top:16px}
table{border-collapse:collapse;width:100%;margin:8px 0 20px}th,td{border:1px solid var(--line);padding:6px 8px;vertical-align:top;text-align:left}
th{background:color-mix(in srgb,var(--line) 40%,transparent)}td.num{text-align:right;white-space:nowrap}
.yes,.a-ok,.a-kind{color:var(--yes);font-weight:600}.no,.a-private,.a-not-kind{color:var(--no);font-weight:600}.a-ask{color:var(--ask);font-weight:600}
q{color:var(--soft);font-size:13px}ul{margin:0;padding-left:18px}li.yes{list-style:none;margin-left:-18px}
.lvl{font-size:12px;white-space:nowrap}.meta{color:var(--soft)}footer{margin-top:40px;color:var(--soft);font-size:13px}
</style></head><body>
<h1>${esc(name)}: data for review</h1>
<p>These tables hold the answers that code can't work out by itself. Please read each entry and its explanation. Every answer in the game comes from these tables once they are marked reviewed.</p>
<ul>${counts.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
${sections.join('\n')}
<footer>Made by <code>node tools/review-data.js</code> from the files in <code>data/</code>. Copyright, 2026, Michael A. Heroux. Content under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</footer>
</body></html>
`;
fs.writeFileSync(path.join(root, 'review-data.html'), html);
console.log(counts.join('\n'));
console.log('\nAll checks passed; wrote review-data.html.');
