// The card catalogue: four moon suits, creatures with attack/health/cost and
// keywords, and spells. Every name, number and rule here is original to
// Moonlit Card Duel. Suits matter: chaining two cards of one suit in a turn
// refunds 1 mana (the Moonchain rule, handled in engine.js).

export const SUITS = {
  crescent: { label: 'Crescent', glyph: '☾', color: '#ffd166', deep: '#8a5a12' },
  star: { label: 'Star', glyph: '★', color: '#7fe7dc', deep: '#14665e' },
  comet: { label: 'Comet', glyph: '✸', color: '#ff9e7a', deep: '#8c3a1d' },
  eclipse: { label: 'Eclipse', glyph: '●', color: '#c9a7ff', deep: '#4b2a86' },
};

export const KEYWORD_TEXT = {
  guard: 'Guard — enemies must attack this first.',
  swift: 'Swift — can attack the turn it is played.',
  drain: 'Drain — damage it deals heals your hero.',
  surge: 'Surge — deals 2 damage to the enemy hero when played.',
  draw: 'Moonweave — draw a card when played.',
};

const creature = (id, name, suit, cost, attack, health, keywords, art, flavour) =>
  ({ id, name, suit, cost, attack, health, keywords, art, flavour, kind: 'creature' });
const spell = (id, name, suit, cost, target, text, art, flavour) =>
  ({ id, name, suit, cost, target, text, art, flavour, kind: 'spell' });

export const CARD_POOL = [
  creature('sprite', 'Crescent Sprite', 'crescent', 1, 2, 1, ['swift'], 'sprite', 'First light, first bite.'),
  creature('imp', 'Lantern Imp', 'comet', 1, 1, 2, [], 'imp', 'It lights the way, mostly.'),
  creature('fox', 'Moonlit Fox', 'crescent', 2, 3, 2, [], 'fox', 'Nine shadows, one fox.'),
  creature('serpent', 'Tide Serpent', 'star', 2, 2, 3, ['drain'], 'serpent', 'The tide gives back.'),
  creature('owl', 'Owl Sentry', 'star', 2, 1, 4, ['guard'], 'owl', 'Nothing passes the roost.'),
  creature('rider', 'Comet Rider', 'comet', 3, 4, 2, ['swift'], 'rider', 'Arrives before the wish.'),
  creature('knight', 'Eclipse Knight', 'eclipse', 3, 3, 4, ['guard'], 'knight', 'Sworn to the dark minute.'),
  creature('weaver', 'Star Sage', 'star', 3, 2, 4, ['draw'], 'weaver', 'She knits tomorrow.'),
  creature('golem', 'Night Golem', 'eclipse', 4, 4, 6, ['guard'], 'golem', 'A hill that decided to walk.'),
  creature('wolf', 'Lunar Wolf', 'crescent', 4, 5, 4, [], 'wolf', 'It howls in silver.'),
  creature('reaper', 'Void Reaper', 'eclipse', 5, 6, 5, ['drain'], 'reaper', 'The harvest is quiet.'),
  creature('dragon', 'Moon Dragon', 'crescent', 7, 8, 8, ['surge'], 'dragon', 'The moon, with teeth.'),
  spell('bolt', 'Moonbolt', 'comet', 1, 'any', 'Deal 3 damage to any target.', 'bolt', 'A falling star, aimed.'),
  spell('blessing', 'Crescent Blessing', 'crescent', 1, 'friendlyCreature', 'Give a friendly creature +2/+2.', 'blessing', 'Grow toward the light.'),
  spell('mend', 'Starlight Mend', 'star', 2, 'none', 'Restore 6 health to your hero. Draw a card.', 'mend', 'Warm as a held hand.'),
  spell('frost', 'Frostmoon', 'star', 3, 'none', 'Deal 1 damage to all enemy creatures and freeze them.', 'frost', 'Even shadows shiver.'),
  spell('nova', 'Eclipse Nova', 'eclipse', 4, 'none', 'Deal 2 damage to all enemy creatures.', 'nova', 'The dark, briefly, burns.'),
];

export const cardById = (id) => CARD_POOL.find((card) => card.id === id);

// Both duelists shuffle the same 26-card moon deck: two of every creature,
// one of the big spells, two of the cheap ones.
export function buildDeck(shuffle) {
  const copies = { bolt: 2, blessing: 2, mend: 1, frost: 1, nova: 1, dragon: 1 };
  const deck = [];
  for (const card of CARD_POOL) {
    const count = copies[card.id] ?? 2;
    for (let i = 0; i < count; i++) deck.push(card.id);
  }
  return shuffle(deck);
}
