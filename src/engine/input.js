// Keyboard (WASD / arrows) and on-screen joystick input.
// Produces a single { x, y } vector: x right, y forward.

const KEY_MAP = {
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(target = window) {
  const held = new Set();
  const joy = { x: 0, y: 0 };

  target.addEventListener('keydown', (e) => {
    if (KEY_MAP[e.code]) {
      held.add(e.code);
      e.preventDefault();
    }
  });
  target.addEventListener('keyup', (e) => held.delete(e.code));
  target.addEventListener('blur', () => held.clear());

  return {
    /** Current direction vector, keyboard and joystick combined. */
    read() {
      let x = joy.x,
        y = joy.y;
      for (const code of held) {
        const [kx, ky] = KEY_MAP[code];
        x += kx;
        y += ky;
      }
      return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    },
    setJoystick(x, y) {
      joy.x = x;
      joy.y = y;
    },
  };
}

/** Attach a simple touch joystick to a container element. */
export function attachJoystick(container, input, radius = 60) {
  const base = document.createElement('div');
  const knob = document.createElement('div');
  Object.assign(base.style, {
    position: 'fixed',
    left: '24px',
    bottom: '24px',
    width: `${radius * 2}px`,
    height: `${radius * 2}px`,
    borderRadius: '50%',
    background: '#ffffff33',
    border: '3px solid #ffffffaa',
    touchAction: 'none',
  });
  Object.assign(knob.style, {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '50px',
    height: '50px',
    marginLeft: '-25px',
    marginTop: '-25px',
    borderRadius: '50%',
    background: '#ffffffdd',
  });
  base.appendChild(knob);
  container.appendChild(base);

  let activeId = null;
  const update = (clientX, clientY) => {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2,
      cy = r.top + r.height / 2;
    let dx = (clientX - cx) / radius,
      dy = -(clientY - cy) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    input.setJoystick(dx, dy);
    knob.style.transform = `translate(${dx * radius * 0.6}px, ${-dy * radius * 0.6}px)`;
  };
  const end = () => {
    activeId = null;
    input.setJoystick(0, 0);
    knob.style.transform = '';
  };

  base.addEventListener('pointerdown', (e) => {
    activeId = e.pointerId;
    base.setPointerCapture(e.pointerId);
    update(e.clientX, e.clientY);
  });
  base.addEventListener('pointermove', (e) => {
    if (e.pointerId === activeId) update(e.clientX, e.clientY);
  });
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
}
