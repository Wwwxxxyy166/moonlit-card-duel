// Rendering: builds the whole scene as HTML from engine state — the title
// screen with its showcase fan, the duel table (both heroes, both hands,
// both boards, mana crystals, log, End Turn), and the win/loss overlays.
// Input is delegated in input.js via data-action attributes.
import { KEYWORD_TEXT, SUITS, cardById } from './cards.js';
import { legalAttackTargets } from './engine.js';
import { cardArtSvg, cardBackSvg, heroPortraitSvg } from './art.js';

const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]
));

export function keywordLabel(keyword) {
  return { guard: '🛡 Guard', swift: '⚡ Swift', drain: '♥ Drain', surge: '✦ Surge', draw: '★ Moonweave' }[keyword];
}

function cardText(card, compact = false) {
  if (card.kind === 'spell') return card.text;
  const words = card.keywords.map((k) => KEYWORD_TEXT[k].split(' — ')[1]).filter(Boolean);
  if (words.length) return card.keywords.map(keywordLabel).join(' · ');
  return compact ? `${SUITS[card.suit].glyph} ${SUITS[card.suit].label} suit` : card.flavour;
}

export function cardFaceHtml(card, options = {}) {
  const suit = SUITS[card.suit];
  const attack = options.attack ?? card.attack;
  const health = options.health ?? card.health;
  const hurt = card.kind === 'creature' && health < (options.maxHealth ?? card.health);
  return `
  <div class="card-face suit-${card.suit}" style="--suit:${suit.color};--suit-deep:${suit.deep}">
    <div class="card-cost ${options.unaffordable ? 'unaffordable' : ''}">${card.cost}</div>
    <div class="card-suit" title="${suit.label} suit">${suit.glyph}</div>
    <div class="card-name">${esc(card.name)}</div>
    ${cardArtSvg(card, options.artUid ?? card.id)}
    <div class="card-type">${suit.glyph} ${suit.label} ${card.kind === 'creature' ? 'Creature' : 'Spell'}</div>
    <div class="card-text">${esc(cardText(card, options.compact))}</div>
    ${card.kind === 'creature' ? `
      <div class="card-attack" title="Attack">⚔ ${attack}</div>
      <div class="card-health ${hurt ? 'hurt' : ''}" title="Health">♥ ${health}</div>` : ''}
  </div>`;
}

function manaCrystalsHtml(duelist) {
  let crystals = '';
  for (let i = 0; i < duelist.maxMana; i++) {
    crystals += `<span class="crystal ${i < duelist.mana ? 'full' : 'spent'}">◆</span>`;
  }
  return `<div class="mana-row" title="Mana crystals">${crystals}
    <span class="mana-count">${duelist.mana}/${duelist.maxMana} mana</span></div>`;
}

function floatersHtml(state, side, uid) {
  return state.floaters
    .filter((f) => f.side === side && f.uid === uid)
    .map((f) => `<span class="floater floater-${f.kind}">${esc(f.text)}</span>`)
    .join('');
}

function heroPanelHtml(state, side, targetable, keyTargeted) {
  const duelist = state[side];
  const active = state.active === side && state.screen === 'table';
  return `
  <div class="hero-panel hero-${side} ${active ? 'hero-active' : ''} ${targetable ? 'targetable' : ''} ${keyTargeted ? 'key-target' : ''}"
       data-action="target" data-side="${side}" data-uid="hero" role="button"
       aria-label="${esc(duelist.name)}, ${duelist.health} health">
    ${heroPortraitSvg(side)}
    <div class="hero-info">
      <div class="hero-name">${esc(duelist.name)}</div>
      <div class="hero-title">${esc(duelist.title)}</div>
      ${manaCrystalsHtml(duelist)}
    </div>
    <div class="hero-health ${duelist.health <= 8 ? 'low' : ''}">♥ ${duelist.health}</div>
    ${floatersHtml(state, side, 'hero')}
  </div>`;
}

function deckPileHtml(duelist, side) {
  return `<div class="deck-pile deck-${side}" title="${duelist.deck.length} cards left in deck">
    ${cardBackSvg()}<span class="deck-count">${duelist.deck.length}</span>
    <span class="deck-label">deck</span></div>`;
}

function enemyHandHtml(state) {
  const backs = state.enemy.hand.map((_, i) =>
    `<div class="enemy-back" style="--i:${i}">${cardBackSvg()}</div>`).join('');
  return `<div class="enemy-hand" aria-label="Opponent hand, ${state.enemy.hand.length} cards">
    ${backs}<span class="enemy-hand-label">Keeper’s hand × ${state.enemy.hand.length}</span></div>`;
}

function boardCreatureHtml(state, side, creature, flags) {
  const card = cardById(creature.cardId);
  const classes = [
    'board-creature',
    flags.ready ? 'ready' : '',
    flags.selected ? 'selected' : '',
    flags.targetable ? 'targetable' : '',
    flags.keyTargeted ? 'key-target' : '',
    creature.frozen ? 'frozen' : '',
    state.lastPlayedUid === creature.uid ? 'just-played' : '',
  ].join(' ');
  return `
  <div class="${classes}" data-action="creature" data-side="${side}" data-uid="${creature.uid}"
       role="button" aria-label="${esc(card.name)}, ${creature.attack} attack, ${creature.health} health">
    ${cardFaceHtml(card, { attack: creature.attack, health: creature.health, maxHealth: creature.maxHealth, artUid: `b${creature.uid}`, compact: true })}
    ${creature.keywords.includes('guard') ? '<span class="guard-badge">🛡 GUARD</span>' : ''}
    ${creature.frozen ? '<span class="frozen-badge">❄ FROZEN</span>' : ''}
    ${flags.ready ? '<span class="ready-badge">READY</span>' : ''}
    ${floatersHtml(state, side, creature.uid)}
  </div>`;
}

function boardRowHtml(state, side, targetKeys, keyTargetKey) {
  const duelist = state[side];
  if (duelist.board.length === 0) {
    return `<div class="board-row board-${side}"><div class="board-empty">${side === 'enemy' ? 'The Keeper’s board is empty' : 'Your board — play a creature card'}</div></div>`;
  }
  const cards = duelist.board.map((creature) => boardCreatureHtml(state, side, creature, {
    ready: side === 'player' && state.active === 'player' && creature.canAttack && creature.attack > 0,
    selected: state.selected?.type === 'attacker' && state.selected.uid === creature.uid,
    targetable: targetKeys.has(`${side}:${creature.uid}`),
    keyTargeted: keyTargetKey === `${side}:${creature.uid}`,
  })).join('');
  return `<div class="board-row board-${side}">${cards}</div>`;
}

function playerHandHtml(state) {
  const cards = state.player.hand.map((id, index) => {
    const card = cardById(id);
    const affordable = card.cost <= state.player.mana && state.active === 'player';
    const selected = state.selected?.type === 'hand' && state.selected.index === index;
    const angle = (index - (state.player.hand.length - 1) / 2) * 3;
    return `
    <div class="hand-card ${affordable ? 'playable' : 'dim'} ${selected ? 'selected' : ''}"
         style="--angle:${angle}deg;--i:${index}" data-action="hand" data-index="${index}"
         role="button" aria-label="Hand card ${index + 1}: ${esc(card.name)}, costs ${card.cost} mana">
      ${cardFaceHtml(card, { unaffordable: !affordable, artUid: `h${index}-${card.id}` })}
      <span class="hand-key">${index + 1}</span>
    </div>`;
  }).join('');
  return `<div class="player-hand">${cards}</div>`;
}

// Which targets glow right now, given the current selection.
export function currentTargets(state) {
  if (!state.selected || state.screen !== 'table') return [];
  if (state.selected.type === 'attacker') return legalAttackTargets(state, 'player');
  const card = cardById(state.player.hand[state.selected.index]);
  if (!card || card.kind !== 'spell') return [];
  if (card.target === 'any') {
    return [
      ...state.enemy.board.map((c) => ({ side: 'enemy', uid: c.uid })),
      { side: 'enemy', uid: 'hero' },
      ...state.player.board.map((c) => ({ side: 'player', uid: c.uid })),
      { side: 'player', uid: 'hero' },
    ];
  }
  if (card.target === 'friendlyCreature') {
    return state.player.board.map((c) => ({ side: 'player', uid: c.uid }));
  }
  return [];
}

function logHtml(state) {
  const lines = state.log.map((line) => `<li>${esc(line)}</li>`).join('');
  return `<aside class="log-panel"><h2>☾ Duel log</h2><ul>${lines}</ul>
    <div class="log-rule"><b>The four moon suits</b><br><span style="color:#ffd166">☾ Crescent</span> · <span style="color:#7fe7dc">★ Star</span><br><span style="color:#ff9e7a">✸ Comet</span> · <span style="color:#c9a7ff">● Eclipse</span><br>Chain a suit to refund mana.</div>
    <div class="log-rule"><b>Keywords</b><br>🛡 Guard — attack it first<br>⚡ Swift — attacks at once<br>♥ Drain — heals its hero<br>✦ Surge — 2 damage on play<br>★ Moonweave — draw a card</div>
    <div class="log-rule"><b>Moonchain:</b> play two cards of one suit
    (☾ Crescent · ★ Star · ✸ Comet · ● Eclipse) in a turn to refund 1 mana.</div>
  </aside>`;
}

function sidePanelHtml(state, ui) {
  const yourTurn = state.active === 'player' && state.screen === 'table';
  return `<aside class="side-panel">
    <div class="turn-badge">Turn ${Math.max(1, state.turn)}</div>
    <div class="turn-who ${yourTurn ? 'yours' : 'theirs'}">${yourTurn ? '✦ Your turn' : '☾ Keeper’s turn'}</div>
    <button class="end-turn" data-action="end-turn" ${yourTurn ? '' : 'disabled'}>
      End Turn <span class="key-hint">Space</span></button>
    <div class="hint-box">${esc(ui.hint)}</div>
    <div class="controls-box">
      <h2>How to play</h2>
      <p>🖱 Click a glowing card to play it, click a <b>READY</b> creature then its target to attack.</p>
      <p>⌨ <b>1–9</b> pick a card · <b>← →</b> choose target · <b>Enter</b> confirm · <b>Space</b> end turn · <b>Esc</b> cancel · <b>M</b> mute</p>
      <p>🛡 Guard creatures must be attacked first. Reduce the Keeper from ♥30 to ♥0!</p>
    </div>
    <div class="score-box">♥ You <b>${state.player.health}</b> — Keeper <b>${state.enemy.health}</b><br>
      <span>Your hand × ${state.player.hand.length} · Keeper hand × ${state.enemy.hand.length}<br>Your deck × ${state.player.deck.length} · Keeper deck × ${state.enemy.deck.length}</span></div>
    <button class="mute-button" data-action="mute">${ui.muted ? '🔇 Sound off (M)' : '🔊 Sound on (M)'}</button>
  </aside>`;
}

export function renderTable(state, ui) {
  const targets = currentTargets(state);
  const targetKeys = new Set(targets.map((t) => `${t.side}:${t.uid}`));
  const keyTarget = targets[ui.keyTargetIndex] ?? null;
  const keyTargetKey = keyTarget ? `${keyTarget.side}:${keyTarget.uid}` : null;
  return `
  <div class="scene table-scene">
    <div class="stars"></div>
    ${logHtml(state)}
    <section class="battlefield">
      <div class="hero-row hero-row-enemy">
        ${deckPileHtml(state.enemy, 'enemy')}
        ${heroPanelHtml(state, 'enemy', targetKeys.has('enemy:hero'), keyTargetKey === 'enemy:hero')}
        ${enemyHandHtml(state)}
      </div>
      ${boardRowHtml(state, 'enemy', targetKeys, keyTargetKey)}
      <div class="table-divider"><span>☾</span></div>
      ${boardRowHtml(state, 'player', targetKeys, keyTargetKey)}
      <div class="hero-row hero-row-player">
        ${heroPanelHtml(state, 'player', targetKeys.has('player:hero'), keyTargetKey === 'player:hero')}
        ${playerHandHtml(state)}
      </div>
    </section>
    ${sidePanelHtml(state, ui)}
    ${state.banner && ui.showBanner ? `<div class="turn-banner">${esc(state.banner)}</div>` : ''}
    ${state.screen === 'win' || state.screen === 'loss' ? renderEndOverlay(state) : ''}
  </div>`;
}

export function renderEndOverlay(state) {
  const won = state.screen === 'win';
  const stats = [
    ['Turns', state.turn],
    ['Cards played', state.stats.cardsPlayed],
    ['Creatures summoned', state.stats.creaturesSummoned],
    ['Damage dealt', state.stats.damageDealt],
    ['Your health', `${Math.max(0, state.player.health)} / 30`],
    ['Keeper health', `${Math.max(0, state.enemy.health)} / 30`],
  ];
  return `
  <div class="end-overlay">
    <div class="end-panel ${won ? 'end-win' : 'end-loss'}">
      <div class="end-moon">${won ? '☾' : '●'}</div>
      <h1>${won ? 'VICTORY!' : 'DEFEAT'}</h1>
      <p class="end-flavour">${won
        ? 'The Eclipse Keeper bows beneath a bright crescent. The night is yours, Mooncaller.'
        : 'The moon slips behind the eclipse… but every night ends. Shuffle up and duel again.'}</p>
      <div class="end-stats">
        ${stats.map(([label, value]) => `<div class="end-stat"><b>${value}</b><span>${label}</span></div>`).join('')}
      </div>
      <div class="end-buttons">
        <button class="big-button" data-action="play-again">↻ Play Again <span class="key-hint">Enter</span></button>
        <button class="ghost-button" data-action="to-title">Title screen</button>
      </div>
    </div>
    ${won ? '<div class="confetti-stars">✦ ★ ☾ ✦ ★ ☾ ✦ ★ ☾ ✦</div>' : ''}
  </div>`;
}

export function renderTitle(state) {
  const showcase = ['dragon', 'knight', 'fox', 'bolt'].map((id, i) => {
    const card = cardById(id);
    return `<div class="showcase-card" style="--i:${i}">${cardFaceHtml(card, { artUid: `t-${id}` })}</div>`;
  }).join('');
  const suitLegend = Object.values(SUITS).map((suit) =>
    `<span class="suit-chip" style="--suit:${suit.color}">${suit.glyph} ${suit.label}</span>`).join('');
  return `
  <div class="scene title-scene">
    <div class="stars"></div>
    <div class="title-moon">☾</div>
    <h1 class="game-title">MOONLIT<br>CARD DUEL</h1>
    <p class="game-subtitle">Out-duel the Eclipse Keeper beneath a crescent moon.<br>
      Summon creatures, chain moon suits, and bring the Keeper from <b>♥ 30</b> to <b>♥ 0</b>.</p>
    <div class="showcase-fan">${showcase}</div>
    <button class="big-button start-button" data-action="start">⚔ Start Duel <span class="key-hint">Enter</span></button>
    <div class="title-suits">${suitLegend}</div>
    <p class="title-help">🖱 Mouse: click cards &amp; targets &nbsp;·&nbsp; ⌨ Keys: 1–9 play · ← → target · Enter confirm · Space end turn</p>
    <p class="title-rule"><b>Moonchain:</b> two cards of one suit in a turn refund 1 mana · <b>Guard</b> must be attacked first · <b>Swift</b> attacks at once</p>
  </div>`;
}

export function renderScene(state, ui) {
  return state.screen === 'title' ? renderTitle(state) : renderTable(state, ui);
}
