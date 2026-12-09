// FairFables pictures: four animal friends the robot shares with, the treats and turns it shares,
// a child and the robot for "Who did the work?", and the answer icons. Original drawings, made with
// Claude. No real people. Code: MIT. Drawings: CC BY 4.0, © 2026 Michael A. Heroux.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FairArt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const L = '#3a4a6b';
  const S = `stroke="${L}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const eyes = (y = 48) => `<circle cx="40" cy="${y}" r="4" fill="${L}"/><circle cx="60" cy="${y}" r="4" fill="${L}"/>`;
  const smile = (y = 60) => `<path d="M42 ${y} Q50 ${y + 7} 58 ${y}" fill="none" ${S}/>`;

  // The friends: names a child can read, each a face in a 100x100 box.
  const FRIENDS = {
    Bunny: `<ellipse cx="38" cy="20" rx="8" ry="20" fill="#f7f4ec" ${S}/><ellipse cx="62" cy="20" rx="8" ry="20" fill="#f7f4ec" ${S}/><circle cx="50" cy="56" r="28" fill="#f7f4ec" ${S}/>${eyes(52)}<circle cx="50" cy="60" r="4" fill="#f472b6"/>${smile(64)}`,
    Bear: `<circle cx="28" cy="32" r="11" fill="#a0704a" ${S}/><circle cx="72" cy="32" r="11" fill="#a0704a" ${S}/><circle cx="50" cy="56" r="30" fill="#a0704a" ${S}/><ellipse cx="50" cy="64" rx="13" ry="10" fill="#e9c27c"/>${eyes(48)}<circle cx="50" cy="60" r="4" fill="${L}"/>${smile(66)}`,
    Fox: `<path d="M22 20 L36 40 L20 46 Z M78 20 L64 40 L80 46 Z" fill="#f4a259" ${S}/><path d="M18 40 Q50 22 82 40 Q78 78 50 86 Q22 78 18 40 Z" fill="#f4a259" ${S}/><path d="M32 62 Q50 92 68 62 Q50 70 32 62 Z" fill="#fff"/>${eyes(50)}<circle cx="50" cy="70" r="4" fill="${L}"/>`,
    Owl: `<path d="M22 24 L32 36 M78 24 L68 36" ${S}/><ellipse cx="50" cy="56" rx="30" ry="32" fill="#9aa3b5" ${S}/><circle cx="38" cy="48" r="11" fill="#fff" ${S}/><circle cx="62" cy="48" r="11" fill="#fff" ${S}/><circle cx="38" cy="48" r="4" fill="${L}"/><circle cx="62" cy="48" r="4" fill="${L}"/><path d="M46 60 L54 60 L50 68 Z" fill="#ffc94a" ${S} stroke-width="2"/>`,
  };
  const NAMES = Object.keys(FRIENDS);

  const TREATS = {
    cookie: { one: 'cookie', many: 'cookies', draw: `<circle cx="20" cy="20" r="15" fill="#d9a066" ${S}/><circle cx="15" cy="16" r="2.5" fill="#5b3a29"/><circle cx="24" cy="22" r="2.5" fill="#5b3a29"/><circle cx="16" cy="26" r="2" fill="#5b3a29"/>` },
    apple: { one: 'apple', many: 'apples', draw: `<path d="M20 10 Q30 4 34 14 Q38 28 26 34 Q20 32 14 34 Q2 28 6 14 Q10 4 20 10 Z" fill="#e5383b" ${S} stroke-width="2.5"/><path d="M20 10 Q20 5 23 2" fill="none" ${S} stroke-width="2.5"/>` },
    sticker: { one: 'sticker', many: 'stickers', draw: `<path d="M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffc94a" ${S} stroke-width="2.5"/>` },
    balloon: { one: 'balloon', many: 'balloons', draw: `<ellipse cx="20" cy="15" rx="11" ry="13" fill="#a78bfa" ${S} stroke-width="2.5"/><path d="M20 28 Q16 34 20 38" fill="none" ${S} stroke-width="2"/>` },
  };
  const SWING = `<path d="M6 4 L34 4 M12 4 L12 26 M28 4 L28 26" ${S} stroke-width="2.5"/><rect x="8" y="26" width="24" height="6" rx="2" fill="#5ec2c6" ${S} stroke-width="2.5"/>`;

  const face = (name, label) => `<svg class="fair-face" viewBox="0 0 100 100" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"'}>${FRIENDS[name]}</svg>`;
  const icon = (draw) => `<svg class="fair-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${draw}</svg>`;
  const treat = (kind) => icon(TREATS[kind].draw);
  const swing = () => icon(SWING);

  // A child (no one in particular) and the robot's head, for who did each part of the work.
  const CHILD = `<svg class="fair-who" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="22" r="13" fill="#f2c9a0" ${S} stroke-width="2.5"/><path d="M7 20 Q8 6 20 7 Q32 6 33 20 Q26 12 20 14 Q14 12 7 20 Z" fill="#5b3a29"/><circle cx="15" cy="23" r="2" fill="${L}"/><circle cx="25" cy="23" r="2" fill="${L}"/><path d="M16 28 Q20 31 24 28" fill="none" ${S} stroke-width="2"/></svg>`;
  const ROBOT = (color) => `<svg class="fair-who" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><line x1="20" y1="8" x2="20" y2="3" ${S} stroke-width="2.5"/><rect x="6" y="8" width="28" height="24" rx="7" fill="${color}" ${S} stroke-width="2.5"/><rect x="10" y="12" width="20" height="15" rx="5" fill="#22324f"/><circle cx="15" cy="19" r="2.5" fill="#bff7f0"/><circle cx="25" cy="19" r="2.5" fill="#bff7f0"/></svg>`;

  const ANSWER_ICONS = {
    ok: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="17" fill="#2e9e6b"/><path d="M11 21 L17 27 L29 13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    ask: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="12" r="7" fill="#f2c9a0" ${S} stroke-width="2.5"/><path d="M6 38 Q6 22 20 22 Q34 22 34 38 Z" fill="#4f8cff" ${S} stroke-width="2.5"/><circle cx="32" cy="10" r="7" fill="#ffc94a" ${S} stroke-width="2"/><path d="M30 8 Q30 5 32 5 Q35 5 34 8 Q33 10 32 11" fill="none" stroke="${L}" stroke-width="1.8"/></svg>`,
    private: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M12 18 L12 12 Q12 4 20 4 Q28 4 28 12 L28 18" fill="none" ${S} stroke-width="4"/><rect x="7" y="17" width="26" height="20" rx="4" fill="#ffc94a" ${S} stroke-width="2.5"/><circle cx="20" cy="26" r="3" fill="${L}"/><rect x="19" y="27" width="2" height="6" fill="${L}"/></svg>`,
    kind: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 35 Q3 23 5 13 Q8 4 20 12 Q32 4 35 13 Q37 23 20 35 Z" fill="#f472b6" ${S} stroke-width="2.5"/></svg>`,
    'not-kind': `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 35 Q3 23 5 13 Q8 4 20 12 L16 20 L23 24 L18 33 Z M22 33 L27 24 L20 20 L22 11 Q32 4 35 13 Q37 23 22 33 Z" fill="#9aa3b5" ${S} stroke-width="2.5"/></svg>`,
    true: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="17" fill="#2e9e6b"/><path d="M11 21 L17 27 L29 13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    false: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="17" fill="#e0544f"/><path d="M13 13 L27 27 M27 13 L13 27" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`,
    fair: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="19" fill="#fff6e0"/><path d="M20 6 L20 34 M8 34 L32 34 M6 12 L34 12" ${S} stroke-width="3"/><path d="M6 12 L2 24 L10 24 Z M34 12 L30 24 L38 24 Z" fill="#5ec2c6" ${S} stroke-width="2"/></svg>`,
    unfair: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="19" fill="#fff6e0"/><path d="M20 6 L20 34 M8 34 L32 34 M6 8 L34 16" ${S} stroke-width="3"/><path d="M6 8 L2 20 L10 20 Z M34 16 L30 28 L38 28 Z" fill="#ff8f88" ${S} stroke-width="2"/></svg>`,
  };

  return { FRIENDS, NAMES, TREATS, face, treat, swing, CHILD, ROBOT, ANSWER_ICONS };
});
