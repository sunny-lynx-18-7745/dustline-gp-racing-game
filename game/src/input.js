// Keyboard + mouse input. Arrow keys / WASD drive, Space is the
// handbrake, R resets to the track, P pauses, M mutes, Enter confirms.
export class Input {
  constructor() {
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.handbrake = false;
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onKey = (e) => {
      const c = e.code;
      if (c === 'ArrowUp' || c === 'KeyW') this.up = true;
      if (c === 'ArrowDown' || c === 'KeyS') this.down = true;
      if (c === 'ArrowLeft' || c === 'KeyA') this.left = true;
      if (c === 'ArrowRight' || c === 'KeyD') this.right = true;
      if (c === 'Space') { this.handbrake = true; this.pressed.add('Space'); }
      if (c === 'Enter') this.pressed.add('Enter');
      if (c === 'KeyR') this.pressed.add('KeyR');
      if (c === 'KeyP') this.pressed.add('KeyP');
      if (c === 'KeyM') this.pressed.add('KeyM');
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
    };
    this.onKeyUp = (e) => {
      const c = e.code;
      if (c === 'ArrowUp' || c === 'KeyW') this.up = false;
      if (c === 'ArrowDown' || c === 'KeyS') this.down = false;
      if (c === 'ArrowLeft' || c === 'KeyA') this.left = false;
      if (c === 'ArrowRight' || c === 'KeyD') this.right = false;
      if (c === 'Space') this.handbrake = false;
    };
    this.onMouse = (e) => {
      const r = e.target.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.clicked = true;
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouse);
  }

  take(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  takeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }
}
