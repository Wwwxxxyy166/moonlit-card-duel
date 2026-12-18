// Input: mouse clicks are delegated from the stage by data-action, and the
// keyboard mirrors every mouse verb — 1-9 pick a hand card, arrow keys cycle
// glowing targets, Enter confirms, Space ends the turn, Esc cancels, M mutes.

export function attachMouseInput(stage, handlers) {
  stage.addEventListener('click', (event) => {
    const element = event.target.closest('[data-action]');
    if (!element || element.disabled) return;
    const { action, index, side, uid } = element.dataset;
    if (action === 'hand') handlers.pickHandCard(Number(index));
    else if (action === 'creature') handlers.clickCreature(side, Number(uid));
    else if (action === 'target') handlers.clickHero(side);
    else if (action === 'end-turn') handlers.endTurn();
    else if (action === 'start' || action === 'play-again') handlers.startDuel();
    else if (action === 'to-title') handlers.toTitle();
    else if (action === 'mute') handlers.toggleMute();
  });
}

export function attachKeyboardInput(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key >= '1' && key <= '9') handlers.pickHandCard(Number(key) - 1);
    else if (key === 'ArrowRight' || key === 'ArrowDown') { event.preventDefault(); handlers.cycleTarget(1); }
    else if (key === 'ArrowLeft' || key === 'ArrowUp') { event.preventDefault(); handlers.cycleTarget(-1); }
    else if (key === 'Enter') handlers.confirm();
    else if (key === ' ' || key === 'Spacebar') { event.preventDefault(); handlers.endTurn(); }
    else if (key === 'Escape') handlers.cancelSelection();
    else if (key === 'm' || key === 'M') handlers.toggleMute();
  });
}
