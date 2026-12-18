// Moonlit Card Duel — boot and controller. Holds the duel state, turns
// clicks and keys into engine moves, runs the Eclipse Keeper's turn step by
// step so the player can follow it, and re-renders after every change.
import { KEYWORD_TEXT, SUITS, cardById } from './cards.js';
import {
  attackWith, endTurn as engineEndTurn, newDuel, playBlockReason, playCard, startDuel,
} from './engine.js';
import { keeperAttackStep, keeperPlayStep, planKeeperTurn } from './ai.js';
import { currentTargets, renderScene } from './render.js';
import { attachKeyboardInput, attachMouseInput } from './input.js';
import { playSound, toggleMute } from './sound.js';
import { presetDuel, shotKindFromLocation } from './shots.js';

const stage = document.getElementById('stage');
const statusLine = document.getElementById('status');

let state = newDuel();
const ui = { hint: '', muted: false, showBanner: false, keyTargetIndex: 0 };
let bannerTimer = null;
let floaterTimer = null;
let keeperTimer = null;

const DEFAULT_HINT = 'Play glowing cards, attack with READY creatures, then End Turn. Chain one suit twice to refund mana!';
const TARGET_HINT = 'Choose a glowing target — click it, or use ← → and Enter. Esc cancels.';

function fitStageToWindow() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStageToWindow);
fitStageToWindow();

function render() {
  stage.innerHTML = renderScene(state, ui);
  statusLine.textContent = ui.hint;
}

function showBannerBriefly() {
  ui.showBanner = true;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { ui.showBanner = false; render(); }, 1500);
}

function clearFloatersSoon() {
  clearTimeout(floaterTimer);
  floaterTimer = setTimeout(() => { state.floaters = []; render(); }, 1350);
}

function afterMove(sound) {
  if (sound) playSound(sound);
  ui.keyTargetIndex = 0;
  if (state.screen === 'win') { ui.hint = 'Victory! Press Enter to duel again.'; playSound('win'); }
  else if (state.screen === 'loss') { ui.hint = 'Defeat. Press Enter to duel again.'; playSound('loss'); }
  else if (!state.selected) ui.hint = DEFAULT_HINT;
  render();
  clearFloatersSoon();
}

function isPlayerTurn() {
  return state.screen === 'table' && state.active === 'player';
}

function resolveTarget(target) {
  const selection = state.selected;
  state.selected = null;
  if (selection.type === 'attacker') {
    attackWith(state, state.player, selection.uid, target);
    afterMove('attack');
  } else {
    playCard(state, state.player, selection.index, target);
    afterMove('play');
  }
}

const handlers = {
  startDuel() {
    clearTimeout(keeperTimer);
    state = newDuel();
    startDuel(state);
    ui.hint = 'Your move! Click a glowing card to play it. You have 1 mana crystal.';
    showBannerBriefly();
    playSound('turn');
    render();
  },

  toTitle() {
    clearTimeout(keeperTimer);
    state = newDuel();
    ui.hint = '';
    render();
  },

  toggleMute() {
    ui.muted = toggleMute();
    render();
  },

  pickHandCard(index) {
    if (!isPlayerTurn()) return;
    const id = state.player.hand[index];
    if (!id) return;
    const card = cardById(id);
    const blocked = playBlockReason(state, state.player, card);
    if (blocked) {
      ui.hint = `${card.name}: ${blocked}`;
      render();
      return;
    }
    if (card.kind === 'spell' && card.target !== 'none') {
      state.selected = { type: 'hand', index };
      ui.hint = `${card.name} — ${TARGET_HINT}`;
      ui.keyTargetIndex = 0;
      render();
      return;
    }
    state.selected = null;
    playCard(state, state.player, index);
    afterMove(card.kind === 'spell' ? 'heal' : 'play');
  },

  clickCreature(side, uid) {
    if (!isPlayerTurn()) return;
    if (state.selected) {
      const target = currentTargets(state).find((t) => t.side === side && t.uid === uid);
      if (target) { resolveTarget(target); return; }
      ui.hint = 'That is not a legal target. ' + TARGET_HINT;
      render();
      return;
    }
    const creature = state.player.board.find((c) => c.uid === uid);
    if (side === 'player' && creature) {
      const card = cardById(creature.cardId);
      if (creature.canAttack && creature.attack > 0) {
        state.selected = { type: 'attacker', uid };
        ui.hint = `${card.name} (${creature.attack}/${creature.health}) — ${TARGET_HINT}`;
        ui.keyTargetIndex = 0;
      } else if (creature.frozen) {
        ui.hint = `${card.name} is frozen and cannot attack this turn.`;
      } else {
        ui.hint = `${card.name} cannot attack yet — creatures wait a turn unless they have Swift.`;
      }
      render();
      return;
    }
    const enemy = state.enemy.board.find((c) => c.uid === uid);
    if (enemy) {
      const card = cardById(enemy.cardId);
      const keywords = card.keywords.map((k) => KEYWORD_TEXT[k]).join(' ');
      ui.hint = `Keeper’s ${card.name}: ⚔${enemy.attack} ♥${enemy.health}, ${SUITS[card.suit].label} suit. ${keywords}`;
      render();
    }
  },

  clickHero(side) {
    if (!isPlayerTurn() || !state.selected) return;
    const target = currentTargets(state).find((t) => t.side === side && t.uid === 'hero');
    if (target) resolveTarget(target);
    else {
      ui.hint = side === 'enemy'
        ? 'A Guard creature blocks the Keeper — attack the Guard first!'
        : 'That hero is not a legal target.';
      render();
    }
  },

  cycleTarget(step) {
    const targets = currentTargets(state);
    if (targets.length === 0) return;
    ui.keyTargetIndex = (ui.keyTargetIndex + step + targets.length) % targets.length;
    render();
  },

  confirm() {
    if (state.screen === 'title' || state.screen === 'win' || state.screen === 'loss') {
      handlers.startDuel();
      return;
    }
    const targets = currentTargets(state);
    if (targets.length > 0) resolveTarget(targets[ui.keyTargetIndex] ?? targets[0]);
  },

  cancelSelection() {
    if (!state.selected) return;
    state.selected = null;
    ui.hint = DEFAULT_HINT;
    render();
  },

  endTurn() {
    if (!isPlayerTurn()) return;
    engineEndTurn(state);
    ui.hint = 'The Eclipse Keeper is thinking… watch its board and hand.';
    showBannerBriefly();
    playSound('turn');
    render();
    runKeeperTurn();
  },
};

function runKeeperTurn() {
  const steps = planKeeperTurn(state);
  let stepIndex = 0;
  const tick = () => {
    if (state.screen !== 'table' || state.active !== 'enemy') return;
    if (stepIndex < steps.length) {
      const step = steps[stepIndex++];
      if (step.type === 'play') {
        if (keeperPlayStep(state, step.cardId)) playSound('play');
        render();
        clearFloatersSoon();
        keeperTimer = setTimeout(tick, 720);
        return;
      }
      // attackAll: one attack per tick until nothing is ready.
      if (keeperAttackStep(state)) {
        playSound('attack');
        render();
        clearFloatersSoon();
        keeperTimer = setTimeout(tick, 720);
        return;
      }
      stepIndex = steps.length;
    }
    engineEndTurn(state);
    ui.hint = `Turn ${state.turn}: you drew a card and have ${state.player.mana} mana. ${DEFAULT_HINT}`;
    showBannerBriefly();
    playSound('turn');
    render();
    clearFloatersSoon();
  };
  keeperTimer = setTimeout(tick, 950);
}

attachMouseInput(stage, handlers);
attachKeyboardInput(handlers);

// A hash like #table opens a preset scene for screenshots; no hash is the
// normal title screen and a fresh playable duel.
const shotKind = shotKindFromLocation();
if (shotKind && shotKind !== 'title') {
  state = presetDuel(shotKind);
  ui.hint = shotKind === 'table'
    ? 'Moonlit Fox is ready — the Keeper’s Guard creatures glow as legal targets.'
    : 'Press Enter to duel again.';
}
render();
