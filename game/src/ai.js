// The Eclipse Keeper: a readable, beatable opponent. It plays its priciest
// affordable cards first (chaining suits when it can), removes your biggest
// threat with Moonbolt, blesses its Guard, then attacks — trading up when a
// creature can kill yours and live, otherwise going for your hero, and
// always taking lethal when it sees it.
import { cardById } from './cards.js';
import { attackWith, canAfford, legalAttackTargets, playBlockReason, playCard } from './engine.js';

export function planKeeperTurn(state) {
  const steps = [];
  const keeper = state.enemy;
  const simulatedMana = { value: keeper.mana };
  const hand = keeper.hand.map((id, index) => ({ id, index, card: cardById(id) }));
  hand.sort((a, b) => b.card.cost - a.card.cost);
  let boardCount = keeper.board.length;
  let lastSuit = null;
  for (const entry of hand) {
    const { card } = entry;
    if (card.cost > simulatedMana.value) continue;
    if (card.kind === 'creature' && boardCount >= 6) continue;
    if (card.id === 'blessing' && boardCount === 0) continue;
    if (card.id === 'mend' && keeper.health > 22) continue;
    if ((card.id === 'nova' || card.id === 'frost') && state.player.board.length < 2) continue;
    simulatedMana.value -= card.cost;
    if (lastSuit === card.suit) simulatedMana.value = Math.min(keeper.maxMana, simulatedMana.value + 1);
    lastSuit = card.suit;
    if (card.kind === 'creature') boardCount += 1;
    steps.push({ type: 'play', cardId: card.id });
  }
  steps.push({ type: 'attackAll' });
  return steps;
}

function bestBoltTarget(state) {
  const threats = [...state.player.board].sort((a, b) => b.attack - a.attack);
  const killable = threats.find((c) => c.health <= 3 && c.attack >= 3);
  if (killable) return { side: 'player', uid: killable.uid };
  if (state.player.health <= 3) return { side: 'player', uid: 'hero' };
  if (threats[0] && threats[0].attack >= 5) return { side: 'player', uid: threats[0].uid };
  return { side: 'player', uid: 'hero' };
}

export function keeperPlayStep(state, cardId) {
  const keeper = state.enemy;
  const handIndex = keeper.hand.indexOf(cardId);
  if (handIndex === -1) return false;
  const card = cardById(cardId);
  if (!canAfford(keeper, card) || playBlockReason(state, keeper, card)) return false;
  let target = null;
  if (card.id === 'bolt') target = bestBoltTarget(state);
  if (card.id === 'blessing') {
    const guard = keeper.board.find((c) => c.keywords.includes('guard')) ?? keeper.board[0];
    if (!guard) return false;
    target = { side: 'enemy', uid: guard.uid };
  }
  playCard(state, keeper, handIndex, target);
  return true;
}

export function keeperAttackStep(state) {
  const keeper = state.enemy;
  const ready = keeper.board.find((c) => c.canAttack && c.attack > 0);
  if (!ready) return false;
  const targets = legalAttackTargets(state, 'enemy');
  const heroTarget = targets.find((t) => t.uid === 'hero');
  const creatureTargets = targets.filter((t) => t.uid !== 'hero')
    .map((t) => ({ target: t, creature: state.player.board.find((c) => c.uid === t.uid) }))
    .filter((entry) => entry.creature);

  // Lethal first, then a trade that kills and survives, then a Guard that
  // blocks the way, otherwise straight at the hero.
  const totalReady = keeper.board.filter((c) => c.canAttack).reduce((sum, c) => sum + c.attack, 0);
  if (heroTarget && totalReady >= state.player.health) {
    attackWith(state, keeper, ready.uid, heroTarget);
    return true;
  }
  const goodTrade = creatureTargets
    .filter(({ creature }) => creature.health <= ready.attack && creature.attack < ready.health && creature.attack >= 3)
    .sort((a, b) => b.creature.attack - a.creature.attack)[0];
  if (goodTrade) {
    attackWith(state, keeper, ready.uid, goodTrade.target);
    return true;
  }
  if (!heroTarget && creatureTargets.length > 0) {
    const weakestGuard = creatureTargets.sort((a, b) => a.creature.health - b.creature.health)[0];
    attackWith(state, keeper, ready.uid, weakestGuard.target);
    return true;
  }
  if (heroTarget) {
    attackWith(state, keeper, ready.uid, heroTarget);
    return true;
  }
  return false;
}
