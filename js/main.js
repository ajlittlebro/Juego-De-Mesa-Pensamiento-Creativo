// The page: shows the game, takes the player's input and lets the bear play.
import { newGame, roll, answer, ranking, restore, GOAL, CATEGORIES, BEAR_KNOWS } from './rules.js';
import { QUESTIONS, namesColour } from './questions.js';
import { TEXTS } from './texts.js';
import { WORLD, SQUARES, drawMap, die, face, faceIcon, symbol } from './map.js';
import { audio, play, setMusic } from './sound.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const board = $('board');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ANIMALS = ['lion', 'fox', 'tiger', 'wolf'];

/** An element with attributes, event handlers and children. Text is always inserted as text. */
function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (name === 'html') node.innerHTML = value; // only for the drawings in map.js
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const store = {
  read(key) {
    try {
      return localStorage.getItem(`fimeno-${key}`);
    } catch {
      return null;
    }
  },
  write(key, value) {
    try {
      if (value === null) localStorage.removeItem(`fimeno-${key}`);
      else localStorage.setItem(`fimeno-${key}`, value);
    } catch {
      // Without storage the game works, it is just not kept.
    }
  },
};

// ---------------------------------------------------------------- state

const wanted = [new URLSearchParams(location.search).get('lang'), store.read('language'), ...(navigator.languages ?? []).map((l) => l.slice(0, 2))];
let language = wanted.find((l) => l && Object.hasOwn(TEXTS, l)) ?? 'en';
let t = TEXTS[language];

let game = restore(store.read('game') ?? '', QUESTIONS);
/** What the panel shows: start, setup, roll, busy, question, answered or over. */
let view = { name: 'start' };
/** What has just happened, as the key of a text and its values, so that it can change language. */
let lines = [];
/** Where the tokens stand on the map. During a move this lags behind the game. */
let shown = [];
/** Goes up whenever a game is left, so that a running animation knows that it is out of date. */
let round = 0;
let setup = { count: 2, names: ['', '', '', ''] };

const save = () => store.write('game', game && game.phase !== 'over' ? JSON.stringify(game) : null);
const current = () => game.players[game.turn];
const question = () => QUESTIONS.find((q) => q.id === game.question.id);
const say = ([key, player, ...values]) => (player === null ? t[key] : t[key](game.players[player], ...values));

function tell(...entry) {
  lines.push(entry);
  announce();
}

/** For screen readers: what is shown as news, and more if there is any. */
function announce(...more) {
  $('status').textContent = [...lines.map(say), ...more.filter(Boolean)].join(' ');
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

// ---------------------------------------------------------------- map

$('land').innerHTML = drawMap();
let whole = false;
let camera = null;
let target = null;
let frame = 0;

const isNear = () => $('map').clientWidth < 480 && !whole && shown.length > 0;

function aim() {
  const { clientWidth: width, clientHeight: height } = $('map');
  if (!width || !height) return;
  const small = width < 480;
  $('view').hidden = !small || !shown.length;
  $('view').textContent = whole ? t.map.near : t.map.whole;
  // Where the whole map is small, the squares only show their number.
  $('map').classList.toggle('far', !isNear() && Math.min(width / WORLD.width, height / WORLD.height) < 0.6);
  $('map').classList.toggle('whole', small && whole && shown.length > 0);
  if (!isNear()) {
    target = [10, 14, WORLD.width - 20, WORLD.height - 28];
    // On a phone the button stands below the island.
    if (small && whole) target[3] += (64 * target[3]) / Math.max(1, height - 64);
  } else {
    const zoom = 0.92;
    const [w, hgt] = [width / zoom, height / zoom];
    const from = shown[Math.min(game.turn, shown.length - 1)];
    const follow = view.follow ?? from;
    const ahead = SQUARES[Math.min(GOAL, follow + 2)];
    const here = SQUARES[follow];
    const middle = [(here.x * 2 + ahead.x) / 3, (here.y * 2 + ahead.y) / 3 - 14];
    const inside = (value, size, all) => (size >= all ? (all - size) / 2 : Math.max(0, Math.min(all - size, value)));
    target = [inside(middle[0] - w / 2, w, WORLD.width), inside(middle[1] - hgt / 2, hgt, WORLD.height), w, hgt];
  }
  if (!camera || calm.matches) {
    camera = [...target];
    board.setAttribute('viewBox', camera.join(' '));
  } else if (!frame) frame = requestAnimationFrame(glide);
}

function glide() {
  camera = camera.map((value, i) => value + (target[i] - value) * 0.14);
  const there = camera.every((value, i) => Math.abs(target[i] - value) < 0.5);
  if (there) camera = [...target];
  board.setAttribute('viewBox', camera.map((v) => v.toFixed(2)).join(' '));
  frame = there ? 0 : requestAnimationFrame(glide);
}

function placeTokens() {
  const tokens = $('tokens');
  if (tokens.children.length !== shown.length) {
    tokens.innerHTML = shown.map((_, i) => `<g class="token ${game.players[i].animal}"><g class="pawn"><path class="stand" d="M-9 17 0 33 9 17z"/><circle class="coin" r="23"/>${face(game.players[i].animal)}</g></g>`).join('');
  }
  shown.forEach((square, i) => {
    const together = shown.map((s, k) => k).filter((k) => shown[k] === square);
    const offset = (together.indexOf(i) - (together.length - 1) / 2) * (together.length > 2 ? 30 : 40);
    const { x, y } = SQUARES[square];
    tokens.children[i].style.transform = `translate(${x + offset}px, ${y - 46}px)`;
    tokens.children[i].classList.toggle('active', view.name !== 'over' && (view.mover ?? game.turn) === i);
  });
  board.setAttribute('aria-label', `${t.map.label}. ${game.players.map((p, i) => `${t.names.full(p)}: ${t.square(shown[i] + 1)}`).join('. ')}`);
  aim();
}

function clearTokens() {
  shown = [];
  $('tokens').replaceChildren();
  board.setAttribute('aria-label', t.map.label);
  aim();
}

async function walk(player, to, mine) {
  while (shown[player] !== to) {
    shown[player] = calm.matches ? to : shown[player] + 1;
    view.follow = shown[player];
    placeTokens();
    play('step');
    await pause(calm.matches ? 0 : 190);
    if (mine !== round) return false;
  }
  return true;
}

// ---------------------------------------------------------------- course of the game

function begin(players) {
  round++;
  game = newGame(players);
  lines = [];
  shown = game.players.map(() => 0);
  $('tokens').replaceChildren();
  whole = false;
  save();
  if (matchMedia('(max-width: 56rem)').matches) scrollTo(0, 0);
}

function playAlone() {
  begin([{ kind: 'you', animal: 'lion' }, { kind: 'bear', animal: 'bear' }]);
  void takeTurn();
}

function playTogether() {
  begin(Array.from({ length: setup.count }, (_, i) => ({ kind: 'named', name: setup.names[i].trim() || t.setup.fallback(i + 1), animal: ANIMALS[i] })));
  show({ name: 'roll' }, true);
}

/** Goes on wherever the game stands: after a reload, after a turn or from the start page. */
function proceed(focus = true) {
  if (game.phase === 'over') show({ name: 'over' }, focus);
  else if (game.phase === 'question') current().kind === 'bear' ? void bearAnswers(round) : show({ name: 'question' }, focus);
  else if (current().kind === 'bear') void takeTurn();
  else show({ name: 'roll' }, focus);
}

function resume(focus = true) {
  round++;
  lines = [];
  shown = game.players.map((p) => p.square);
  $('tokens').replaceChildren();
  tell('resumed', null);
  placeTokens();
  proceed(focus);
}

async function takeTurn() {
  const mine = round;
  const player = game.turn;
  const { kind } = current();
  const spots = 1 + Math.floor(Math.random() * 6);
  if (kind !== 'bear') lines = [];
  const event = roll(game, spots, QUESTIONS);
  save();
  show({ name: 'busy', mover: player, face: 1 + Math.floor(Math.random() * 6), rolling: true, follow: event.from }, true);
  play('die');
  if (!calm.matches) {
    for (let i = 0; i < 6; i++) {
      view.face = 1 + Math.floor(Math.random() * 6);
      panel.querySelector('.die-place').innerHTML = die(view.face);
      await pause(75);
      if (mine !== round) return;
    }
  }
  view.rolling = false;
  view.face = spots;
  if (event.type === 'stay') tell('stay', player, spots, event.needed);
  else tell('moved', player, spots, event.to + 1);
  render();
  if (event.type !== 'stay' && !(await walk(player, event.to, mine))) return;
  renderScores();
  if (event.type === 'win') {
    await pause(500);
    if (mine === round) finish();
  } else if (event.type === 'stay') {
    await pause(kind === 'bear' ? 900 : 1500);
    if (mine === round) proceed();
  } else if (kind === 'bear') {
    await pause(350);
    if (mine === round) void bearAnswers(mine);
  } else {
    await pause(250);
    if (mine === round) show({ name: 'question', mover: player }, true);
  }
}

async function bearAnswers(mine) {
  const event = answer(game, Math.random() < BEAR_KNOWS);
  save();
  if (view.name !== 'busy') show({ name: 'busy', mover: event.player, rolling: false, follow: event.from }, true);
  tell(event.type, event.player, event.to + 1);
  render();
  if (!(await walk(event.player, event.to, mine))) return;
  renderScores();
  await pause(900);
  if (mine !== round) return;
  if (event.won) finish();
  else proceed();
}

async function reply(right, chosen) {
  const mine = round;
  const asked = question();
  const event = answer(game, right);
  if (!event) return;
  save();
  lines = [];
  view = { name: 'answered', mover: event.player, right, chosen, asked, order: view.order, event, follow: event.to };
  tell(event.type, event.player, event.to + 1);
  announce(...remarks());
  render();
  panel.querySelector('.next').focus();
  play(right ? 'right' : 'wrong');
  if (await walk(event.player, event.to, mine)) renderScores();
}

function finish() {
  show({ name: 'over' }, true);
  if (game.players[game.winner].kind !== 'bear') celebrate();
}

/** Paper in the colours of the five categories. */
function celebrate() {
  play('right');
  if (calm.matches) return;
  const paper = h('div', { class: 'paper', 'aria-hidden': 'true' });
  document.body.append(paper);
  for (let i = 0; i < 70; i++) {
    const piece = h('i', { class: CATEGORIES[i % CATEGORIES.length] });
    piece.style.left = `${Math.random() * 100}%`;
    paper.append(piece);
    piece.animate([{ transform: 'translateY(-5vh) rotate(0)' }, { transform: `translate(${Math.random() * 120 - 60}px, 105vh) rotate(${Math.random() * 1200 - 600}deg)` }], { duration: 2200 + Math.random() * 1600, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'both' });
  }
  setTimeout(() => paper.remove(), 4500);
}

function toStart() {
  round++;
  lines = [];
  clearTokens();
  show({ name: 'start' }, 'always');
}

// ---------------------------------------------------------------- panel

/** The focus follows the game unless the player is using something outside the panel, such as the rules. */
function show(next, focus = false) {
  const active = document.activeElement;
  const free = focus === 'always' || !active || active === document.body || panel.contains(active);
  view = next;
  if (view.name === 'question') view.order = game.question.order;
  render();
  renderScores();
  if (shown.length) placeTokens();
  if (focus && free) (panel.querySelector('[data-focus]') ?? panel).focus();
}

const button = (label, onclick, attributes = {}) => h('button', { type: 'button', onclick, ...attributes }, label);
const news = () => (lines.length ? h('div', { class: 'news' }, lines.map((l) => h('p', {}, say(l)))) : null);

const screens = {
  start: () => [
    h('h2', { tabindex: '-1', 'data-focus': true }, t.start.heading),
    h('p', { class: 'lead' }, t.start.text),
    h('div', { class: 'stack' },
      game && game.phase !== 'over' && button(t.start.resume, () => resume(), { class: 'main' }),
      button([h('span', { class: 'button-face', html: faceIcon('bear') }), t.start.solo], playAlone, { class: game && game.phase !== 'over' ? 'plain' : 'main' }),
      button(t.start.group, () => show({ name: 'setup' }, true), { class: 'plain' }),
    ),
  ],

  setup: () => [
    h('h2', { tabindex: '-1', 'data-focus': true }, t.setup.heading),
    h('form', { onsubmit: (e) => { e.preventDefault(); playTogether(); } },
      h('fieldset', { class: 'count' }, h('legend', {}, t.setup.count), [2, 3, 4].map((n) => h('label', {}, h('input', { type: 'radio', name: 'count', value: n, checked: n === setup.count, onchange: () => { setup.count = n; render(); panel.querySelector('[name=count]:checked').focus(); } }), h('span', {}, `${n}`)))),
      h('div', { class: 'names' }, Array.from({ length: setup.count }, (_, i) => {
        const input = h('input', { type: 'text', maxlength: '16', autocomplete: 'off', placeholder: t.setup.fallback(i + 1), 'aria-label': t.setup.name(i + 1), oninput: (e) => { setup.names[i] = e.target.value; } });
        input.value = setup.names[i];
        return h('div', { class: ANIMALS[i] }, h('span', { class: 'coin-place', html: faceIcon(ANIMALS[i]) }), input);
      })),
      h('div', { class: 'stack' }, h('button', { type: 'submit', class: 'main' }, t.setup.go), button(t.setup.back, () => show({ name: 'start' }, true), { class: 'plain' })),
    ),
  ],

  roll: () => [
    news(),
    h('h2', {}, t.turn(current())),
    button([h('span', { class: 'button-die', html: die(5) }), t.roll], () => void takeTurn(), { class: 'main', 'data-focus': true }),
  ],

  busy: () => [
    h('div', { class: 'turn' }, h('h2', {}, t.turn(game.players[view.mover])), view.face ? h('span', { class: `die-place${view.rolling ? ' rolling' : ''}`, html: die(view.face) }) : null),
    view.rolling && !lines.length ? h('p', { class: 'news' }, t.rolling) : news(),
  ],

  question: () => {
    const q = question();
    const { question: text, options } = q.text[language];
    return [
      heading(q.category),
      h('h2', { class: 'ask', tabindex: '-1', 'data-focus': true }, text),
      q.options
        ? h('div', { class: 'options' }, view.order.map((i) => button(options[i], () => void reply(i === 0, i))))
        : h('form', { class: 'open', onsubmit: (e) => { e.preventDefault(); const value = e.target.elements.answer.value; if (value.trim()) void reply(namesColour(value), value); } },
            h('label', { for: 'answer' }, t.open.label), h('input', { id: 'answer', name: 'answer', type: 'text', maxlength: '80', autocomplete: 'off', required: true }), h('button', { type: 'submit', class: 'main' }, t.open.send)),
    ];
  },

  answered: () => {
    const q = view.asked;
    const { question: text, options } = q.text[language];
    return [
      heading(q.category),
      h('h2', { class: 'ask' }, text),
      q.options ? h('ul', { class: 'options' }, view.order.map((i) => h('li', { class: i === 0 ? 'correct' : i === view.chosen ? 'mistaken' : '' }, options[i]))) : h('p', { class: 'given' }, view.chosen),
      h('div', { class: `news ${view.right ? 'good' : 'bad'}` },
        h('p', {}, say(lines[0])),
        remarks().map((remark) => h('p', {}, remark)),
      ),
      button(game.phase === 'over' ? t.toResult : t.next(current()), () => { lines = []; round++; shown = game.players.map((p) => p.square); game.phase === 'over' ? finish() : proceed(); }, { class: 'main next' }),
    ];
  },

  over: () => [
    h('h2', { tabindex: '-1', 'data-focus': true }, t.over.won(game.players[game.winner])),
    h('h3', {}, t.over.ranking),
    h('ol', { class: 'ranking' }, ranking(game).map(({ player }) => h('li', { class: player.animal }, h('span', { class: 'coin-place', html: faceIcon(player.animal) }), h('b', {}, t.names.short(player)), h('span', {}, `${t.square(player.square + 1)}, ${t.points(player.points)}`)))),
    game.players[0].kind === 'you' ? [h('h3', {}, t.over.skills), h('dl', { class: 'skills' }, CATEGORIES.map((c) => {
      const [known, asked] = game.players[0].skills[c] ?? [0, 0];
      return h('div', {}, h('dt', {}, h('span', { class: 'symbol-place', html: symbol(c) }), h('span', {}, t.categories[c], h('small', {}, t.skills[c]))), h('dd', {}, asked ? t.over.known(known, asked) : '–'));
    }))] : null,
    h('div', { class: 'stack' }, button(t.over.again, again, { class: 'main' }), button(t.over.others, () => { game = null; toStart(); }, { class: 'plain' })),
  ],
};

function again() {
  if (game.players[0].kind === 'you') return playAlone();
  begin(game.players.map(({ kind, name, animal }) => ({ kind, name, animal })));
  show({ name: 'roll' }, true);
}

/** What belongs to an answer besides its result. */
function remarks() {
  const { options, text } = view.asked;
  return [
    options ? !view.right && t.solution(text[language].options[0]) : view.right ? t.open.right : t.open.wrong,
    view.event.streak >= 3 && t.streak(view.event.streak),
  ].filter(Boolean);
}

const heading = (category) => h('p', { class: 'category' }, h('span', { class: 'symbol-place', html: symbol(category) }), h('b', {}, t.categories[category]), h('span', {}, t.skills[category]));

function render() {
  panel.dataset.view = view.name;
  panel.replaceChildren(...screens[view.name]().flat().filter(Boolean));
}

function renderScores() {
  const playing = shown.length > 0 && game;
  $('scores').hidden = !playing;
  if (!playing) return;
  const active = view.name === 'over' ? -1 : view.mover ?? game.turn;
  $('scores').replaceChildren(...game.players.map((p, i) => h('li', { class: `${p.animal}${i === active ? ' active' : ''}` },
    h('span', { class: 'coin-place', html: faceIcon(p.animal) }),
    h('b', {}, t.names.short(p)),
    h('span', { class: 'where' }, t.square(shown[i] + 1)),
    h('span', { class: 'points' }, h('b', {}, `${p.points}`), ` ${t.pointsOnly(p.points)}`))));
}

// ---------------------------------------------------------------- frame of the page

function renderFrame() {
  document.documentElement.lang = language;
  document.title = t.title;
  document.querySelector('meta[name=description]').content = t.description;
  $('subtitle').textContent = t.subtitle;
  $('languages').setAttribute('aria-label', t.language);
  $('languages').replaceChildren(...[['de', 'Deutsch'], ['en', 'English'], ['es', 'Español']].map(([code, name]) => button(code.toUpperCase(), () => setLanguage(code), { lang: code, 'aria-label': `${code.toUpperCase()}, ${name}`, 'aria-pressed': `${code === language}` })));
  $('tools').replaceChildren(
    button(t.rules, () => $('rules').showModal()),
    button(t.sound, (e) => { audio.sound = !audio.sound; e.currentTarget.setAttribute('aria-pressed', `${audio.sound}`); play('step'); }, { 'aria-pressed': `${audio.sound}` }),
    button(t.music, (e) => { setMusic(!audio.music); e.currentTarget.setAttribute('aria-pressed', `${audio.music}`); }, { 'aria-pressed': `${audio.music}` }),
    button(t.restart, toStart),
  );
  $('credit').replaceChildren(t.credit, ' · ', h('a', { href: 'https://github.com/ajlittlebro/Juego-De-Mesa-Pensamiento-Creativo' }, t.code));
  $('rules').replaceChildren(
    h('h2', { id: 'rules-title' }, t.rules),
    ...t.rulesText.flatMap(([title, text]) => [h('h3', {}, title), h('p', {}, text)]),
    h('form', { method: 'dialog' }, h('button', { class: 'main' }, t.close)),
  );
}

function setLanguage(code) {
  language = code;
  t = TEXTS[code];
  store.write('language', code);
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', code);
    history.replaceState(null, '', url);
  }
  const written = $('answer')?.value;
  renderFrame();
  render();
  renderScores();
  if (written) $('answer').value = written;
  if (shown.length) placeTokens();
  else clearTokens();
  $('languages').querySelector(`[lang=${code}]`).focus();
}

$('view').addEventListener('click', () => {
  whole = !whole;
  aim();
});
new ResizeObserver(aim).observe($('map'));

renderFrame();
if (game) resume(false);
else {
  clearTokens();
  show({ name: 'start' });
}
