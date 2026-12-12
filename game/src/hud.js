// Lantern Labyrinth — the heads-up display.
// One job: keep the DOM bar above the canvas honest about the run:
// level, time, steps, keys, lantern oil, compass uses and map explored.

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export class Hud {
  constructor(root) {
    this.el = {
      level: root.querySelector('#hud-level'),
      time: root.querySelector('#hud-time'),
      steps: root.querySelector('#hud-steps'),
      keys: root.querySelector('#hud-keys'),
      oil: root.querySelector('#hud-oil-fill'),
      oilText: root.querySelector('#hud-oil-text'),
      compass: root.querySelector('#hud-compass'),
      map: root.querySelector('#hud-map'),
      message: root.querySelector('#hud-message'),
    };
    this._messageTimer = 0;
  }

  /** Refresh every field from the live run state. Cheap enough each frame. */
  update(run) {
    this.el.level.textContent = `Level ${run.levelIndex + 1}/5 · ${run.levelName}`;
    this.el.time.textContent = formatTime(run.elapsed);
    this.el.steps.textContent = `${run.steps} steps`;
    this.el.keys.textContent = `🗝 ${run.keysHeld}`;
    this.el.oil.style.width = `${Math.max(0, Math.min(100, run.oil))}%`;
    this.el.oil.style.background = run.oil > 30 ? '#4cc9f0' : '#ff5d5d';
    this.el.oilText.textContent = `Oil ${Math.round(run.oil)}%`;
    this.el.compass.textContent = `🧭 ${run.compassUses}`;
    this.el.map.textContent = `Map ${run.mapPercent}%`;
  }

  /** Flash a short note under the HUD ("Key found!", "The door is locked"). */
  message(text, ms = 2200) {
    this.el.message.textContent = text;
    this.el.message.style.opacity = '1';
    clearTimeout(this._messageTimer);
    this._messageTimer = setTimeout(() => {
      this.el.message.style.opacity = '0';
    }, ms);
  }
}
