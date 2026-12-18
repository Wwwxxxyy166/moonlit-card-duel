// The duel engine: heroes, mana crystals, hands, boards, combat, spells,
// the Moonchain suit rule, fatigue and the win/loss check. Pure state
// changes only — rendering lives in render.js, the opponent in ai.js.
import { buildDeck, cardById } from './cards.js';

export const HERO_HEALTH = 30;
export const MAX_MANA = 10;
export const MAX_BOARD = 6;
export const MAX_HAND = 9;

let nextUid = 1;

export function shuffled(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeDuelist(name, title, isPlayer, random) {
  return {
    name, title, isPlayer,
    health: HERO_HEALTH, maxHealth: HERO_HEALTH,
    mana: 0, maxMana: 0, fatigue: 0,
    deck: buildDeck((ids) => shuffled(ids, random)),
    hand: [], board: [], lastSuitThisTurn: null,
  };
}

export function newDuel(random = Math.random) {
  const state = {
    screen: 'title',
    turn: 0,
    active: 'player',
    player: makeDuelist('You', 'Mooncaller', true, random),
    enemy: makeDuelist('Eclipse Keeper', 'Keeper of the Dark Minute', false, random),
    log: [],
    selected: null,        // { type: 'hand'|'attacker', index } while targeting
    banner: null,
    floaters: [],          // { side, uid|'hero', text, kind } damage/heal popups
    lastPlayedUid: null,
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesSummoned: 0 },
    winner: null,
  };
  return state;
}

export function startDuel(state) {
  state.screen = 'table';
  state.turn = 1;
  drawCards(state, state.player, 4);
  drawCards(state, state.enemy, 4);
  beginTurn(state, state.player, true);
  pushLog(state, 'The duel begins under a crescent moon.');
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 7) state.log.shift();
}

export function drawCards(state, duelist, count) {
  for (let i = 0; i < count; i++) {
    if (duelist.deck.length === 0) {
      duelist.fatigue += 1;
      hurtHero(state, duelist, duelist.fatigue, 'fatigue');
      pushLog(state, `${duelist.name} has no cards left — fatigue ${duelist.fatigue}!`);
      continue;
    }
    const id = duelist.deck.pop();
    if (duelist.hand.length < MAX_HAND) duelist.hand.push(id);
  }
}

export function beginTurn(state, duelist, firstTurn = false) {
  state.active = duelist.isPlayer ? 'player' : 'enemy';
  duelist.maxMana = Math.min(MAX_MANA, duelist.maxMana + 1);
  duelist.mana = duelist.maxMana;
  duelist.lastSuitThisTurn = null;
  for (const creature of duelist.board) {
    creature.canAttack = !creature.frozen;
    creature.frozen = false;
  }
  if (!firstTurn) drawCards(state, duelist, 1);
  state.banner = duelist.isPlayer ? `Your turn ${state.turn}` : 'Eclipse Keeper’s turn';
}

export function endTurn(state) {
  state.selected = null;
  if (state.active === 'player') {
    beginTurn(state, state.enemy);
  } else {
    state.turn += 1;
    beginTurn(state, state.player);
  }
}

const foeOf = (state, duelist) => (duelist.isPlayer ? state.enemy : state.player);

export function canAfford(duelist, card) {
  return duelist.mana >= card.cost;
}

export function playBlockReason(state, duelist, card) {
  if (!canAfford(duelist, card)) return `Needs ${card.cost} mana — you have ${duelist.mana}.`;
  if (card.kind === 'creature' && duelist.board.length >= MAX_BOARD) return 'Your board is full (6 creatures).';
  if (card.target === 'friendlyCreature' && duelist.board.length === 0) return 'No friendly creature to bless.';
  return null;
}

// Pays the cost, applies Moonchain, and resolves the card. `target` is
// { side: 'player'|'enemy', uid: number|'hero' } for targeted spells.
export function playCard(state, duelist, handIndex, target = null) {
  const card = cardById(duelist.hand[handIndex]);
  duelist.hand.splice(handIndex, 1);
  duelist.mana -= card.cost;
  if (duelist.lastSuitThisTurn === card.suit && duelist.mana < duelist.maxMana) {
    duelist.mana += 1;
    pushLog(state, `Moonchain! ${duelist.name} refunds 1 mana.`);
    state.floaters.push({ side: duelist.isPlayer ? 'player' : 'enemy', uid: 'hero', text: '+1 mana', kind: 'mana' });
  }
  duelist.lastSuitThisTurn = card.suit;
  if (duelist.isPlayer) state.stats.cardsPlayed += 1;

  if (card.kind === 'creature') {
    const creature = {
      uid: nextUid++, cardId: card.id, attack: card.attack, health: card.health,
      maxHealth: card.health, keywords: [...card.keywords],
      canAttack: card.keywords.includes('swift'), frozen: false, justPlayed: true,
    };
    duelist.board.push(creature);
    state.lastPlayedUid = creature.uid;
    if (duelist.isPlayer) state.stats.creaturesSummoned += 1;
    pushLog(state, `${duelist.name} summons ${card.name} (${card.attack}/${card.health}).`);
    if (card.keywords.includes('surge')) hurtHero(state, foeOf(state, duelist), 2, 'damage');
    if (card.keywords.includes('draw')) drawCards(state, duelist, 1);
  } else {
    pushLog(state, `${duelist.name} casts ${card.name}.`);
    resolveSpell(state, duelist, card, target);
  }
  checkGameEnd(state);
  return card;
}

function resolveSpell(state, duelist, card, target) {
  const foe = foeOf(state, duelist);
  if (card.id === 'bolt' && target) damageTarget(state, duelist, target, 3);
  if (card.id === 'blessing' && target) {
    const creature = duelist.board.find((c) => c.uid === target.uid);
    if (creature) {
      creature.attack += 2; creature.health += 2; creature.maxHealth += 2;
      state.floaters.push({ side: duelist.isPlayer ? 'player' : 'enemy', uid: creature.uid, text: '+2/+2', kind: 'heal' });
    }
  }
  if (card.id === 'mend') {
    healHero(state, duelist, 6);
    drawCards(state, duelist, 1);
  }
  if (card.id === 'frost') {
    for (const creature of [...foe.board]) {
      creature.frozen = true;
      damageCreature(state, foe, creature, 1);
    }
  }
  if (card.id === 'nova') {
    for (const creature of [...foe.board]) damageCreature(state, foe, creature, 2);
  }
}

export function damageTarget(state, source, target, amount) {
  const side = target.side === 'player' ? state.player : state.enemy;
  if (target.uid === 'hero') {
    hurtHero(state, side, amount, 'damage');
    if (source.isPlayer) state.stats.damageDealt += amount;
  } else {
    const creature = side.board.find((c) => c.uid === target.uid);
    if (creature) damageCreature(state, side, creature, amount);
  }
}

export function damageCreature(state, owner, creature, amount) {
  creature.health -= amount;
  state.floaters.push({ side: owner.isPlayer ? 'player' : 'enemy', uid: creature.uid, text: `-${amount}`, kind: 'damage' });
  if (creature.health <= 0) {
    owner.board = owner.board.filter((c) => c.uid !== creature.uid);
    pushLog(state, `${cardById(creature.cardId).name} falls.`);
  }
}

export function hurtHero(state, duelist, amount, kind) {
  duelist.health -= amount;
  state.floaters.push({ side: duelist.isPlayer ? 'player' : 'enemy', uid: 'hero', text: `-${amount}`, kind });
}

export function healHero(state, duelist, amount) {
  const healed = Math.min(amount, duelist.maxHealth - duelist.health);
  duelist.health += healed;
  if (healed > 0) {
    state.floaters.push({ side: duelist.isPlayer ? 'player' : 'enemy', uid: 'hero', text: `+${healed}`, kind: 'heal' });
  }
}

// Guard creatures must be attacked before anything behind them.
export function legalAttackTargets(state, attackerSide) {
  const defender = attackerSide === 'player' ? state.enemy : state.player;
  const guards = defender.board.filter((c) => c.keywords.includes('guard'));
  const side = attackerSide === 'player' ? 'enemy' : 'player';
  if (guards.length > 0) return guards.map((c) => ({ side, uid: c.uid }));
  return [...defender.board.map((c) => ({ side, uid: c.uid })), { side, uid: 'hero' }];
}

export function attackWith(state, duelist, attackerUid, target) {
  const attacker = duelist.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.canAttack) return;
  attacker.canAttack = false;
  attacker.justPlayed = false;
  const defender = foeOf(state, duelist);
  const attackerName = cardById(attacker.cardId).name;
  if (target.uid === 'hero') {
    pushLog(state, `${attackerName} strikes ${defender.name} for ${attacker.attack}!`);
    hurtHero(state, defender, attacker.attack, 'damage');
    if (duelist.isPlayer) state.stats.damageDealt += attacker.attack;
    if (attacker.keywords.includes('drain')) healHero(state, duelist, attacker.attack);
  } else {
    const victim = defender.board.find((c) => c.uid === target.uid);
    if (!victim) return;
    pushLog(state, `${attackerName} attacks ${cardById(victim.cardId).name}.`);
    const dealt = attacker.attack;
    damageCreature(state, defender, victim, dealt);
    if (duelist.isPlayer) state.stats.damageDealt += dealt;
    if (attacker.keywords.includes('drain')) healHero(state, duelist, dealt);
    damageCreature(state, duelist, attacker, victim.attack);
  }
  checkGameEnd(state);
}

export function checkGameEnd(state) {
  if (state.screen !== 'table') return;
  if (state.enemy.health <= 0 && state.player.health > 0) finishDuel(state, 'player');
  else if (state.player.health <= 0) finishDuel(state, 'enemy');
}

function finishDuel(state, winner) {
  state.winner = winner;
  state.screen = winner === 'player' ? 'win' : 'loss';
  state.selected = null;
  pushLog(state, winner === 'player' ? 'The Eclipse Keeper bows. You win!' : 'The moon goes dark. You lose.');
}
