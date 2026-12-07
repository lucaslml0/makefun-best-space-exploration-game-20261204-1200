// Starlight Survey — keyboard and mouse input.
// Tracks held keys by code, edge-triggered presses, and mouse clicks in
// canvas coordinates. The game polls `held` every frame and consumes
// `pressed` events once, so a single tap never fires twice.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    };
    this._onKeyUp = (e) => this.held.delete(e.code);
    this._onBlur = () => {
      this.held.clear();
      this.pressed.clear();
    };
    this._onMouseMove = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * this.canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * this.canvas.height;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
  }

  // True while the key is held down.
  isDown(code) {
    return this.held.has(code);
  }

  // True once, on the frame after the key went down. Consumed on read.
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  // True once after a mouse click. Consumed on read.
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  // Call at the end of each frame so unclaimed presses do not linger.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  // Clear all input state (e.g. when a new game starts, so a held key from
  // the title screen never leaks into play).
  reset() {
    this.held.clear();
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
