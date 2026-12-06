// Debug frame-time counter (Milestone 10, issue #57).
//
// Creates a small DOM overlay showing FPS, frame time (ms) and draw calls.
// Only active when ?debug=true is present in the URL. When absent, no DOM
// is created and no performance code runs — zero overhead in production.
//
// Pure module: no Three.js dependency. Uses performance.now() for timing
// and reads renderer.info.render.calls for draw call count.

/**
 * Create a frame-time counter overlay.
 *
 * @param {object} [options]
 * @param {() => number} [options.now] clock in ms, like performance.now()
 * @param {HTMLElement} [options.container] where to append the overlay
 * @param {() => number} [options.getDrawCalls] returns current draw call count
 * @returns {{
 *   tick: () => void,
 *   destroy: () => void,
 *   getFps: () => number,
 *   getFrameTime: () => number,
 *   getElement: () => HTMLElement,
 * }}
 */
export function createFrameCounter({
  now = () => performance.now(),
  container = document.body,
  getDrawCalls = () => 0,
} = {}) {
  const el = document.createElement('div');
  el.style.cssText = [
    'position: fixed',
    'top: 8px',
    'left: 8px',
    'background: rgba(0,0,0,0.7)',
    'color: #0f0',
    'font-family: monospace',
    'font-size: 14px',
    'padding: 6px 10px',
    'border-radius: 4px',
    'pointer-events: none',
    'z-index: 9999',
    'line-height: 1.4',
  ].join('; ');

  const fpsLabel = document.createElement('div');
  const timeLabel = document.createElement('div');
  const drawLabel = document.createElement('div');
  el.appendChild(fpsLabel);
  el.appendChild(timeLabel);
  el.appendChild(drawLabel);
  container.appendChild(el);

  // Ring buffer of recent frame times for FPS calculation.
  const SAMPLE_SIZE = 60;
  const frameTimes = new Float64Array(SAMPLE_SIZE);
  let sampleIndex = 0;
  let sampleCount = 0;
  let lastTime = now();

  function tick() {
    const currentTime = now();
    const delta = currentTime - lastTime;
    lastTime = currentTime;

    // Store in ring buffer.
    frameTimes[sampleIndex] = delta;
    sampleIndex = (sampleIndex + 1) % SAMPLE_SIZE;
    if (sampleCount < SAMPLE_SIZE) sampleCount++;

    // Calculate average frame time and FPS.
    let total = 0;
    for (let i = 0; i < sampleCount; i++) {
      total += frameTimes[i];
    }
    const avgFrameTime = sampleCount > 0 ? total / sampleCount : 0;
    const fps = avgFrameTime > 0 ? 1000 / avgFrameTime : 0;

    // Update labels.
    fpsLabel.textContent = `FPS: ${fps.toFixed(1)}`;
    timeLabel.textContent = `Frame: ${avgFrameTime.toFixed(2)} ms`;
    drawLabel.textContent = `Draws: ${getDrawCalls()}`;
  }

  function destroy() {
    el.remove();
  }

  function getFps() {
    if (sampleCount === 0) return 0;
    let total = 0;
    for (let i = 0; i < sampleCount; i++) {
      total += frameTimes[i];
    }
    const avgFrameTime = total / sampleCount;
    return avgFrameTime > 0 ? 1000 / avgFrameTime : 0;
  }

  function getFrameTime() {
    if (sampleCount === 0) return 0;
    let total = 0;
    for (let i = 0; i < sampleCount; i++) {
      total += frameTimes[i];
    }
    return total / sampleCount;
  }

  function getElement() {
    return el;
  }

  return { tick, destroy, getFps, getFrameTime, getElement };
}

/**
 * Check if debug mode is enabled via the URL.
 *
 * @param {string} [search] the URL search string (e.g. window.location.search)
 * @returns {boolean} true when ?debug=true is present
 */
export function isDebugEnabled(search = window.location.search) {
  return new URLSearchParams(search).get('debug') === 'true';
}