// FairFables: use the robot well. Keep private things private, be fair to everyone, know what a
// robot is and isn't, and be honest about its help. Built on FablesCore: this file supplies the
// settings and the pictures; the welcome, level bar, robot and big buttons are FablesCore's shared
// kids kit (fables-core/kids/). Tap only, with read-aloud. Every answer was worked out by
// tools/build-bank.js. Code: MIT, © 2026 Michael A. Heroux.

(function () {
  'use strict';
  const { FablesKids } = window;
  const Art = window.FairArt;
  const BANK = window.FAIRFABLES_BANK;
  const GAME_ID = 'fairfables';

  // This tab's player's store (kids/players.js): each child keeps their own stars and progress.
  const store = FablesKids.players.store(GAME_ID);
  const kit = FablesKids.kit({
    store,
    intro: (robots) => {
      const names = robots.map((r) => r.name);
      return `Hi! We're ${names.slice(0, -1).join(', ')} and ${names.at(-1)}. We're robots, and we like to help. Help us be safe, fair, kind and honest! Tap to answer. You get a star for every puzzle you play.`;
    },
  });
  const { el, svg } = kit;
  const I = Art.ANSWER_ICONS;
  const ANSWERS = {
    private: [['ok', 'OK to tell'], ['ask', 'Ask a grown-up first'], ['private', 'Keep it private']],
    kind: [['kind', 'Kind'], ['not-kind', 'Not kind'], ['ask', 'Ask a grown-up']],
  };

  // ------------------------------------------------------------------ read aloud
  function speakText(puzzle, d) {
    const say = `${d.say} ${d.ask}`;
    if (puzzle.kind === 'private' || puzzle.kind === 'kind') return `${say} ${ANSWERS[puzzle.kind].map((a) => a[1]).join('. Or: ')}.`;
    if (puzzle.kind === 'honest') return `${say} ${d.choices.join(' Or: ')}`;
    if (puzzle.kind === 'fair') {
      let what;
      if (d.type === 'share') what = d.friends.map((f, i) => `${f} got ${d.got[i] || 'none'}.`).join(' ');
      else if (d.type === 'turns') what = `The turns went: ${d.order.join(', ')}.`;
      else what = d.teams.map((t, i) => `Team ${i + 1}: ${t.join(' and ')}.`).join(' ') + (d.out.length ? ` ${d.out.join(' and ')} not picked.` : '');
      return `${d.say} ${what} ${d.ask}${d.choices ? ` ${d.choices.join(' Or: ')}` : ''}`;
    }
    return say;
  }

  // ------------------------------------------------------------------ the boards
  const face = (name) => el('span', { class: 'fair-friend' }, svg(Art.face(name)), el('span', { class: 'fair-name' }, name));
  function fairBoard(puzzle, d, level, play) {
    let board;
    if (d.type === 'share') {
      const t = Art.TREATS[d.treat];
      board = el('div', { class: 'fair-share' }, d.friends.map((f, i) => el('div', { class: 'fair-col', role: 'img', 'aria-label': `${f}: ${d.got[i] ? `${d.got[i]} ${d.got[i] === 1 ? t.one : t.many}` : 'none'}` },
        el('div', { class: 'fair-pile' }, d.got[i] ? Array.from({ length: d.got[i] }, () => svg(Art.treat(d.treat))) : el('span', { class: 'fair-none' }, 'none')),
        face(f))));
    } else if (d.type === 'turns') {
      board = el('div', {}, el('p', { class: 'fair-note' }, svg(Art.swing(), 'fair-swing'), 'Turns, in order:'),
        el('ol', { class: 'fair-turns', 'aria-label': `The turns went: ${d.order.join(', ')}` }, d.order.map((f) => el('li', {}, face(f)))));
    } else {
      board = el('div', { class: 'fair-teams' },
        d.teams.map((t, i) => el('div', { class: 'fair-team' }, el('b', {}, `Team ${i + 1}`), el('div', { class: 'fair-row' }, t.map(face)))),
        d.out.length ? el('div', { class: 'fair-team out' }, el('b', {}, 'Not picked'), el('div', { class: 'fair-row' }, d.out.map(face))) : null);
    }
    const choices = d.choices ? d.choices.map((c, i) => ({ v: i, label: c, icon: c.startsWith('Fair') ? I.fair : I.unfair }))
      : [{ v: true, label: 'Fair', icon: I.fair }, { v: false, label: 'Not fair', icon: I.unfair }];
    return { board, answers: kit.answers(play, level, choices, d.answer, d.choices ? 'list' : 'two') };
  }
  function honestBoard(puzzle, d, level, play) {
    const robot = kit.robotOf(puzzle);
    const board = el('ul', { class: 'fair-parts' }, d.parts.map((p) => el('li', {},
      svg(p.who === 'child' ? Art.CHILD : Art.ROBOT(robot.head)), el('span', {}, `${p.who === 'child' ? d.maker : 'The robot'} ${p.did}.`))));
    const choices = d.choices.map((c, i) => ({ v: i, label: c }));
    return { board, answers: kit.answers(play, level, choices, d.answer, 'list') };
  }
  function tableBoard(puzzle, d, level, play) {
    const choices = puzzle.kind === 'friend'
      ? [{ v: true, label: 'True', icon: I.true }, { v: false, label: 'Not true', icon: I.false }]
      : ANSWERS[puzzle.kind].map(([v, label]) => ({ v, label, icon: I[v] }));
    return { board: null, answers: kit.answers(play, level, choices, d.answer, choices.length === 2 ? 'two' : 'list') };
  }
  const BOARDS = { fair: fairBoard, honest: honestBoard, private: tableBoard, friend: tableBoard, kind: tableBoard };

  function render(puzzle, area, play) {
    area.replaceChildren();
    const level = kit.levelOf(puzzle, play.answers);
    if (!level) return kit.welcome(area, () => render(puzzle, area, play));
    const d = puzzle[level];
    const redraw = () => render(puzzle, area, play);
    const { board, answers } = BOARDS[puzzle.kind](puzzle, d, level, play);
    // Honest stories: the robot says only who made what; the parts are drawn on the board.
    const say = puzzle.kind === 'honest' ? `${d.say.split('. ')[0]}.` : d.say;
    kit.screen(area, { puzzle, play, level, say, ask: d.ask, speak: speakText(puzzle, d), board, answers, redraw });
  }

  window.Fables.start({
    game: {
      id: GAME_ID,
      name: 'FairFables',
      tagline: 'Be safe, fair and kind',
      icon: 'icons/icon.svg',
      color: '#6d4c41',
      colorDark: '#d7a98c',
      year: 2026,
      maxAttempts: 2,
      effort: true, // a star for every puzzle played, right or wrong; no score, no streak
      weeklyRamp: false,
      newGames: false, // the family's other games are for grown-ups
      url: 'https://collegeville.github.io/FairFables/',
      feedbackUrl: 'https://github.com/Collegeville/FairFables/issues/new?title=Puzzle%20{id}%20({serial})',
      version: BANK.version,
      conceptLabels: { private: 'Keep it private', fair: 'Fair for everyone', friend: 'Is the robot a friend?', honest: 'Who did the work?', kind: 'Is that kind?' },
      levelLabels: { 1: 'Early reader', 2: 'Big kid' },
      messages: { played: [
        'Safe, fair and honest. Great job!',
        'You know how to use a robot well.',
        'When in doubt, ask a grown-up. You did great!',
        'Kind and fair. See you tomorrow!',
        'You and the robot make a good team.',
      ] },
      help: `
        <h2>How to play</h2>
        <p>The robots like to help, and you help them be safe, fair, kind and honest. Decide what is private, check that everyone got a fair share, tell what's true about robots, and say who did the work.</p>
        <p>Tap the speaker to hear the question. You get a star for every puzzle you play, right or wrong. If it's not right, you get one more try.</p>
        <p>Every day there are three puzzles, and on Sunday a mix of five. Want more? Tap <b>Unlimited</b>.</p>
        <p><a href="grown-ups.html">For grown-ups</a>: what each puzzle teaches, the levels, and privacy.</p>`,
    },
    store,
    bank: BANK,
    intro: false, // the game's own welcome, with the level choice, comes first
    render,
    check: FablesKids.checkAgainst((puzzle, d) => d.answer),
    resultNote: (puzzle) => kit.resultNote(puzzle),
  });
})();
