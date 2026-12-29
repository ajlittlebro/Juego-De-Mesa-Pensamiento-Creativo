// The rules of the game, without any reference to the page.

export const GOAL = 45; // squares are counted from 0, the players see 1 to 46
export const CATEGORIES = ['mat', 'cie', 'art', 'his', 'log'];
export const BEAR_KNOWS = 0.6;

/** The category of a square; the first and the last have none. */
export const categoryAt = (square) => (square <= 0 || square >= GOAL ? null : CATEGORIES[(square - 1) % CATEGORIES.length]);

/** kind: 'you' (alone against the bear), 'bear' or 'named' */
export function newGame(players) {
  return {
    version: 2,
    players: players.map(({ kind, name = '', animal }) => ({ kind, name, animal, square: 0, points: 0, streak: 0, skills: {} })),
    turn: 0,
    phase: 'roll', // 'roll', 'question' or 'over'
    question: null,
    used: [],
    winner: null,
  };
}

const passTurn = (game) => {
  game.turn = (game.turn + 1) % game.players.length;
  game.phase = 'roll';
  game.question = null;
};

const win = (game) => {
  game.phase = 'over';
  game.question = null;
  game.winner = game.turn;
};

/** Every question of a category comes up once before any is repeated. The bear does not use up questions. */
function draw(game, category, questions, random) {
  const all = questions.filter((q) => q.category === category);
  let open = all.filter((q) => !game.used.includes(q.id));
  if (!open.length) {
    game.used = game.used.filter((id) => !all.some((q) => q.id === id));
    open = all;
  }
  const question = open[Math.floor(random() * open.length)];
  if (game.players[game.turn].kind !== 'bear') game.used.push(question.id);
  const order = question.options ? shuffled(question.options, random) : [];
  return { id: question.id, category, order };
}

function shuffled(length, random) {
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Moves the player whose turn it is. Whoever rolls more than the goal needs stays put and loses the turn. */
export function roll(game, die, questions, random = Math.random) {
  if (game.phase !== 'roll') return null;
  const player = game.players[game.turn];
  const event = { type: 'move', player: game.turn, die, from: player.square, to: player.square + die };
  if (event.to > GOAL) {
    passTurn(game);
    return { ...event, type: 'stay', to: event.from, needed: GOAL - event.from };
  }
  player.square = event.to;
  if (event.to === GOAL) {
    win(game);
    return { ...event, type: 'win' };
  }
  game.question = draw(game, categoryAt(event.to), questions, random);
  game.phase = 'question';
  return event;
}

/** A right answer gives a point and one more square, which asks no further question but can win the game. */
export function answer(game, right) {
  if (game.phase !== 'question') return null;
  const player = game.players[game.turn];
  const { category } = game.question;
  const event = { type: right ? 'right' : 'wrong', player: game.turn, category, from: player.square, to: player.square, streak: 0 };
  const [known, asked] = player.skills[category] ?? [0, 0];
  player.skills[category] = [known + (right ? 1 : 0), asked + 1];
  player.streak = right ? player.streak + 1 : 0;
  if (right) {
    player.points++;
    player.square++;
    event.to = player.square;
    event.streak = player.streak;
  }
  if (player.square === GOAL) {
    win(game);
    event.won = true;
  } else passTurn(game);
  return event;
}

/** The winner first, then by square and by points. */
export const ranking = (game) =>
  game.players
    .map((player, index) => ({ player, index }))
    .sort((a, b) => (b.index === game.winner) - (a.index === game.winner) || b.player.square - a.player.square || b.player.points - a.player.points || a.index - b.index);

const whole = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;

/** Reads a saved game. Anything incomplete or changed by hand is discarded. */
export function restore(text, questions) {
  let game;
  try {
    game = JSON.parse(text);
  } catch {
    return null;
  }
  if (game?.version !== 2 || !Array.isArray(game.players) || game.players.length < 2 || game.players.length > 4) return null;
  if (!whole(game.turn, game.players.length - 1) || !['roll', 'question'].includes(game.phase)) return null;
  if (!Array.isArray(game.used) || !game.used.every((id) => questions.some((q) => q.id === id))) return null;
  const fine = game.players.every(
    (p) =>
      ['you', 'bear', 'named'].includes(p?.kind) &&
      ['lion', 'fox', 'tiger', 'wolf', 'bear'].includes(p.animal) &&
      typeof p.name === 'string' &&
      p.name.length <= 16 &&
      whole(p.square, GOAL - 1) &&
      whole(p.points, 999) &&
      whole(p.streak, 999) &&
      p.skills !== null &&
      typeof p.skills === 'object' &&
      !Array.isArray(p.skills) &&
      Object.entries(p.skills).every(([c, v]) => CATEGORIES.includes(c) && Array.isArray(v) && v.length === 2 && v.every((n) => whole(n, 999))),
  );
  if (!fine) return null;
  const kinds = game.players.map((p) => p.kind).join();
  if (kinds !== 'you,bear' && !game.players.every((p) => p.kind === 'named')) return null;
  if (game.phase === 'question') {
    const question = questions.find((q) => q.id === game.question?.id);
    const order = game.question?.order;
    if (!question || question.category !== categoryAt(game.players[game.turn].square)) return null;
    if (!Array.isArray(order) || !order.every(Number.isInteger) || [...order].sort().join() !== Array.from({ length: question.options ?? 0 }, (_, i) => i).join()) return null;
    game.question.category = question.category;
  } else game.question = null;
  game.winner = null;
  return game;
}
