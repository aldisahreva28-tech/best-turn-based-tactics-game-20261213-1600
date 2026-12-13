// Mouse + keyboard input, translated into tile/button/action callbacks.
// Coordinates are converted from CSS pixels to the 1280x800 logical canvas.
import { BOARD, buttonsFor } from './render.js';
import { COLS, ROWS, MISSIONS } from './maps.js';
import { G } from './state.js';

export function bindInput(canvas, handlers) {
  const toLogical = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (1280 / rect.width),
      y: (ev.clientY - rect.top) * (800 / rect.height),
    };
  };
  const tileAtPoint = (p) => {
    const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
    const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
    return tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
  };

  canvas.addEventListener('mousemove', (ev) => {
    const p = toLogical(ev);
    handlers.onHover(G.screen === 'battle' ? tileAtPoint(p) : null, p);
  });
  canvas.addEventListener('click', (ev) => {
    const p = toLogical(ev);
    for (const b of buttonsFor()) {
      if (b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        handlers.onButton(b.id);
        return;
      }
    }
    if (G.screen === 'campaign') {
      // mission rows
      for (let row = 0; row <= MISSIONS.length; row++) {
        const y = 172 + row * 72;
        if (p.x >= 60 && p.x <= 760 && p.y >= y && p.y <= y + 62) {
          handlers.onCampaignPick(row < MISSIONS.length ? row : -1);
          return;
        }
      }
      return;
    }
    if (G.screen !== 'battle') return;
    const tile = tileAtPoint(p);
    if (tile) handlers.onTile(tile.x, tile.y);
  });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    };
    if (moves[k]) {
      ev.preventDefault();
      handlers.onCursorMove(moves[k][0], moves[k][1]);
    } else if (k === 'enter' || k === ' ') { ev.preventDefault(); handlers.onConfirmKey(); }
    else if (k === 'escape') handlers.onCancel();
    else if (k === 'e') handlers.onButton('endturn');
    else if (k === 'tab') { ev.preventDefault(); handlers.onCycle(); }
    else if (k === 'm') handlers.onButton('mute');
    else if (k === 'u') handlers.onButton('undo');
  });
}
