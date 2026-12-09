// Writes review.html: every puzzle in the bank, at both levels, with its pictures, its answer and
// its explanation, for Mike to read. Called by tools/build-bank.js. Spoilers, by design.
'use strict';
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { ROBOTS } = require('../fables-core/kids/robots.js');
const Art = require('../art/friends.js');

const LEVEL = { early: 'Early reader', big: 'Big kid' };
const ANSWER_TEXT = {
  private: { ok: 'OK to tell', ask: 'Ask a grown-up first', private: 'Keep it private' },
  kind: { kind: 'Kind', 'not-kind': 'Not kind', ask: 'Ask a grown-up' },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The fair-for-everyone pictures: what each friend got, a turn order, or two teams.
function fairBoard(d) {
  const face = (f) => `<span class="face">${Art.face(f, f)}<small>${f}</small></span>`;
  if (d.type === 'share') return `<div class="friends">${d.friends.map((f, i) => `<div class="friend">${face(f)}<span class="got">${Art.treat(d.treat).repeat(d.got[i]) || '<i>none</i>'}</span></div>`).join('')}</div>`;
  if (d.type === 'turns') return `<p class="meta">Turns on the swing, in order:</p><div class="row">${d.order.map((f) => face(f)).join('')}</div>`;
  return `<div class="row">${d.teams.map((t, i) => `<div class="team"><b>Team ${i + 1}</b><div class="row">${t.map(face).join('')}</div></div>`).join('')}${d.out.length ? `<div class="team out"><b>Not picked</b><div class="row">${d.out.map(face).join('')}</div></div>` : ''}</div>`;
}
function board(p, d) {
  if (p.kind === 'fair') return fairBoard(d);
  if (p.kind === 'honest') return `<ul class="parts">${d.parts.map((x) => `<li>${x.who === 'child' ? Art.CHILD : Art.ROBOT(ROBOTS[p.robot].head)} ${esc(x.who === 'child' ? d.maker : 'The robot')} ${esc(x.did)}</li>`).join('')}</ul>`;
  return '';
}
function choices(p, d) {
  const list = p.kind === 'private' || p.kind === 'kind' ? d.choices.map((c) => ANSWER_TEXT[p.kind][c])
    : p.kind === 'friend' ? ['True', 'Not true']
      : p.kind === 'fair' && !d.choices ? ['Fair', 'Not fair']
        : d.choices;
  const right = p.kind === 'private' || p.kind === 'kind' ? d.choices.indexOf(d.answer)
    : p.kind === 'friend' ? (d.answer ? 0 : 1)
      : p.kind === 'fair' && !d.choices ? (d.answer ? 0 : 1)
        : d.answer;
  return `<ol>${list.map((t, i) => `<li class="${i === right ? 'yes' : ''}">${esc(t)}${i === right ? ' ✔' : ''}</li>`).join('')}</ol>`;
}
function card(p, level, where) {
  const d = p[level];
  if (!d) return '';
  return `<article class="card"><p class="meta">${esc(where)} · ${LEVEL[level]} · ${esc(p.label)} · ${ROBOTS[p.robot].name}${d.entry ? ` · <code>${esc(d.entry)}</code>` : ''}</p>
    <p class="say">“${esc(d.say)}” <b>${esc(d.ask)}</b></p>${board(p, d)}${choices(p, d)}<p>${esc(d.why)}</p></article>`;
}

function writeReview(bank, out = join(__dirname, '..', 'review.html')) {
  const days = bank.daily.map((day) => `<section><h2>#${day.serial} · ${day.date} · ${esc(day.title)}</h2>
    ${day.parts.map((p, k) => `<div class="pair">${card(p, 'early', `${day.serial}${'abcde'[k]}`)}${card(p, 'big', `${day.serial}${'abcde'[k]}`)}</div>`).join('')}</section>`).join('');
  const unlimited = bank.unlimited.map((p) => card(p, p.early ? 'early' : 'big', `U-${p.serial}`)).join('');
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>FairFables: every puzzle, for review</title>
<style>
:root{color-scheme:light dark;--ink:light-dark(#22324f,#f3f0e6);--bg:light-dark(#fffdf7,#1b2338);--card:light-dark(#fff,#26314d);--line:light-dark(#d9d3c4,#3a4a6b);--soft:light-dark(#5a6680,#b9c1d6);--yes:light-dark(#1f7a50,#6fd3a0)}
body{margin:0 auto;max-width:1200px;padding:20px;font:15px/1.45 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
h2{margin-top:32px;border-top:2px solid var(--line);padding-top:12px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
@media(max-width:800px){.pair{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px}.meta{color:var(--soft);font-size:13px;margin:4px 0}
.say{font-size:17px}li.yes{color:var(--yes);font-weight:700}
.row,.friends{display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end}.friend{display:flex;flex-direction:column;align-items:center;gap:2px;width:90px}
.face{display:inline-flex;flex-direction:column;align-items:center;width:46px;font-size:11px}.face svg{width:46px;height:46px}
.got{display:flex;flex-wrap:wrap;justify-content:center}.got svg{width:22px;height:22px}.team{border:2px solid var(--line);border-radius:10px;padding:4px}.team.out{border-style:dashed}
.parts{list-style:none;padding:0}.parts li{display:flex;align-items:center;gap:6px}.parts svg{width:26px;height:26px}
</style></head><body>
<h1>FairFables: every puzzle, for review</h1>
<p>${bank.daily.length} daily rounds from ${bank.daily[0].date}, each with its Early reader and Big kid version side by side, then ${bank.unlimited.length} Unlimited puzzles. The table entries (with their id) come from the reviewed files in <code>data/</code>; an entry may come up twice in the four weeks, never twice in one round. Fair-for-everyone puzzles are made by code and counted again by the checker. Nothing here is typed in by hand.</p>
${days}
<h2>Unlimited</h2><div class="pair">${unlimited}</div>
<footer><p>Made by <code>node tools/build-bank.js</code>. Copyright, 2026, Michael A. Heroux. Content under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p></footer>
</body></html>
`;
  writeFileSync(out, html);
}

module.exports = { writeReview };
