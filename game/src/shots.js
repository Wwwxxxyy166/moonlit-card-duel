// Preset mid-duel scenes for screenshots and demos, reached with a URL hash
// (#table, #win, #loss). They are ordinary engine states rendered by the
// same code as a live duel — the default page load is the title screen and
// a normal playable game.
import { cardById } from './cards.js';
import { newDuel, pushLog } from './engine.js';

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let presetUid = 900;
function presetCreature(cardId, health, canAttack) {
  const card = cardById(cardId);
  return {
    uid: presetUid++, cardId, attack: card.attack,
    health: health ?? card.health, maxHealth: card.health,
    keywords: [...card.keywords], canAttack, frozen: false, justPlayed: false,
  };
}

export function presetDuel(kind) {
  const state = newDuel(seededRandom(20261218));
  state.screen = 'table';
  state.turn = 6;
  state.active = 'player';

  state.player.health = 24;
  state.player.maxMana = 6;
  state.player.mana = 4;
  state.player.deck = state.player.deck.slice(0, 14);
  state.player.hand = ['wolf', 'bolt', 'blessing', 'sprite', 'nova'];
  const fox = presetCreature('fox', 2, true);
  state.player.board = [
    fox,
    presetCreature('knight', 3, false),
    presetCreature('weaver', 4, true),
  ];

  state.enemy.health = 19;
  state.enemy.maxMana = 6;
  state.enemy.mana = 2;
  state.enemy.deck = state.enemy.deck.slice(0, 13);
  state.enemy.hand = ['imp', 'serpent', 'frost', 'reaper', 'mend'];
  state.enemy.board = [
    presetCreature('owl', 4, false),
    presetCreature('golem', 5, false),
    presetCreature('rider', 2, false),
  ];

  state.selected = { type: 'attacker', uid: fox.uid };
  state.stats = { cardsPlayed: 9, damageDealt: 17, creaturesSummoned: 6 };
  pushLog(state, 'Eclipse Keeper summons Night Golem (4/6).');
  pushLog(state, 'Moonlit Fox attacks Owl Sentry.');
  pushLog(state, 'You cast Moonbolt — 3 damage!');
  pushLog(state, 'Moonchain! You refund 1 mana.');
  pushLog(state, 'Your turn 6 — Moonlit Fox is ready.');

  if (kind === 'win') {
    state.screen = 'win';
    state.winner = 'player';
    state.enemy.health = 0;
    state.player.health = 14;
    state.turn = 9;
    state.selected = null;
    state.stats = { cardsPlayed: 16, damageDealt: 34, creaturesSummoned: 10 };
    pushLog(state, 'Lunar Wolf strikes Eclipse Keeper for 5!');
    pushLog(state, 'The Eclipse Keeper bows. You win!');
  }
  if (kind === 'loss') {
    state.screen = 'loss';
    state.winner = 'enemy';
    state.player.health = 0;
    state.enemy.health = 11;
    state.turn = 10;
    state.selected = null;
    state.stats = { cardsPlayed: 14, damageDealt: 23, creaturesSummoned: 9 };
    pushLog(state, 'Void Reaper strikes You for 6!');
    pushLog(state, 'The moon goes dark. You lose.');
  }
  return state;
}

export function shotKindFromLocation() {
  const hash = window.location.hash.replace('#', '');
  const query = new URLSearchParams(window.location.search).get('shot');
  const kind = hash || query || '';
  return ['title', 'table', 'win', 'loss'].includes(kind) ? kind : null;
}
