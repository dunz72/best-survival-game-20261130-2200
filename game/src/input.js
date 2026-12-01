// Keyboard and mouse state, polled by the player and the crafting code.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this._pressed = new Set();
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this._pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.down = true;
        this.mouse.clicked = true;
      }
    });
    window.addEventListener('mouseup', () => (this.mouse.down = false));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
  }

  down(key) {
    return this.keys.has(key.toLowerCase());
  }

  // True once, on the frame the key went down. Consumed by endFrame().
  pressed(key) {
    return this._pressed.has(key.toLowerCase());
  }

  get moveX() {
    return (this.down('d') || this.down('arrowright') ? 1 : 0) - (this.down('a') || this.down('arrowleft') ? 1 : 0);
  }

  get moveY() {
    return (this.down('s') || this.down('arrowdown') ? 1 : 0) - (this.down('w') || this.down('arrowup') ? 1 : 0);
  }

  endFrame() {
    this._pressed.clear();
    this.mouse.clicked = false;
  }
}
