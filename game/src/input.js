// Pointer and keyboard input, with no game rules in it: the caller hands it a function
// that turns client pixels into logical field pixels, and it queues clicks and keys for
// the loop to take. Hover is read live; clicks are queued so a fast double-click never
// drops a step, and the same click is never delivered twice.

export const KEY_CONFIRM = 'confirm';
export const KEY_PAUSE = 'pause';

export function createInput(canvas, toLogical) {
  const clicks = [];
  const keys = [];
  const mouse = { x: -1, y: -1, inside: false };

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return toLogical(event.clientX - rect.left, event.clientY - rect.top);
  }

  canvas.addEventListener('pointermove', (event) => {
    const at = point(event);
    mouse.x = at.x;
    mouse.y = at.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    // Only the primary button plays the game; a right-click is never an action.
    if (event.button !== 0) return;
    event.preventDefault();
    const at = point(event);
    clicks.push({ x: at.x, y: at.y, button: event.button });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      keys.push(KEY_CONFIRM);
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      keys.push(KEY_PAUSE);
    }
  });

  function takeClicks() {
    if (clicks.length === 0) return [];
    return clicks.splice(0, clicks.length);
  }

  function takeKeys() {
    if (keys.length === 0) return [];
    return keys.splice(0, keys.length);
  }

  return { mouse, takeClicks, takeKeys };
}
