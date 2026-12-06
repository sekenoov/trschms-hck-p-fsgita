interface Layer {
  share: number;
  radius: [number, number];
  speed: [number, number];
  alpha: number;
  sway: number;
}

interface Flake {
  layer: number;
  x: number;
  y: number;
  r: number;
  v: number;
  a: number;
  amp: number;
  freq: number;
  phase: number;
}

interface Cap {
  top: number;
  left: number;
  right: number;
  heights: Float32Array;
  grain: Float32Array;
}

export interface SnowOptions {
  density: number;
  size: number;
}

const LAYERS: readonly Layer[] = [
  { share: 0.5, radius: [0.7, 1.2], speed: [12, 20], alpha: 0.45, sway: 6 },
  { share: 0.35, radius: [1.2, 2.1], speed: [22, 36], alpha: 0.7, sway: 10 },
  { share: 0.15, radius: [2.1, 3.4], speed: [38, 56], alpha: 0.95, sway: 14 },
];

const CATCHERS = [
  "[data-catch-snow]",
  ".gcard",
  ".gift",
  ".ios-list",
  ".btn",
  ".slider",
  ".invite__code",
  ".letter",
  ".countdown__cell",
  ".sheet",
  ".segmented",
  ".xch__group",
].join(",");

const COLUMN = 3;
const MAX_DEPTH = 7;
const AMBIENT_RATE = 0.7;
const MAX_FLAKES = 420;

const between = ([min, max]: [number, number]) => min + Math.random() * (max - min);

export class Snowfall {
  boost = 0;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprite = Snowfall.makeSprite();
  private readonly capLayer = document.createElement("canvas");
  private flakes: Flake[] = [];
  private caps = new Map<Element, Cap>();
  private width = 0;
  private height = 0;
  private dpr = 1;
  private running = false;
  private last = 0;
  private frameId = 0;
  private scale = 1;
  private targetScale = 1;
  private nextShift = 0;
  private capsDirty = true;
  private nextCapPaint = 0;
  private nextMeasure = 0;
  private readonly observer: ResizeObserver;
  private readonly reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly host: HTMLElement,
    private readonly options: SnowOptions,
  ) {
    this.ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.scale = this.targetScale = options.size;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  start(): void {
    if (this.reduceMotion) {
      this.draw();
      return;
    }
    if (this.running || document.hidden) return;
    this.running = true;
    this.last = 0;
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  destroy(): void {
    this.stop();
    this.observer.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
  }

  measureColliders(): void {
    const box = this.host.getBoundingClientRect();
    const next = new Map<Element, Cap>();
    for (const el of this.host.querySelectorAll<HTMLElement>(CATCHERS)) {
      if (el.closest(".dock, .toast, dialog")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 12) continue;
      const inset = Math.min(r.height / 2, 10);
      const left = r.left - box.left + inset;
      const right = r.right - box.left - inset;
      const columns = Math.max(2, Math.round((right - left) / COLUMN));
      const previous = this.caps.get(el);
      const cap = previous && previous.heights.length === columns ? previous : Snowfall.newCap(columns, previous);
      cap.top = r.top - box.top;
      cap.left = left;
      cap.right = right;
      next.set(el, cap);
    }
    this.caps = next;
    this.capsDirty = true;
  }

  private static newCap(columns: number, previous?: Cap): Cap {
    const heights = new Float32Array(columns);
    if (previous) {
      for (let i = 0; i < columns; i++) heights[i] = previous.heights[Math.floor((i / columns) * previous.heights.length)] ?? 0;
    }
    const grain = new Float32Array(columns);
    let wave = Math.random();
    for (let i = 0; i < columns; i++) {
      wave += (Math.random() - 0.5) * 0.35;
      wave = Math.min(1, Math.max(0, wave));
      grain[i] = 0.55 + wave * 0.75;
    }
    return { top: 0, left: 0, right: 0, heights, grain };
  }

  private onVisibility = () => (document.hidden ? this.stop() : this.start());

  private resize(): void {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.width = this.host.clientWidth;
    this.height = this.host.clientHeight;
    for (const c of [this.canvas, this.capLayer]) {
      c.width = this.width * this.dpr;
      c.height = this.height * this.dpr;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const target = Math.min(MAX_FLAKES, Math.round(((this.width * this.height) / 3400) * this.options.density));
    this.flakes = Array.from({ length: target }, () => this.spawn(true));
    this.measureColliders();
    if (this.reduceMotion) this.draw();
  }

  private spawn(anywhere: boolean): Flake {
    const roll = Math.random();
    let layer = 0;
    let acc = 0;
    for (; layer < LAYERS.length - 1; layer++) {
      acc += LAYERS[layer]!.share;
      if (roll < acc) break;
    }
    const spec = LAYERS[layer]!;
    return {
      layer,
      x: Math.random() * this.width,
      y: anywhere ? Math.random() * this.height : -6,
      r: between(spec.radius) * this.scale,
      v: between(spec.speed) * (0.85 + this.scale * 0.15),
      a: spec.alpha * (0.7 + Math.random() * 0.3),
      amp: spec.sway * (0.5 + Math.random()),
      freq: 0.4 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
    };
  }

  private land(flake: Flake, previousY: number): boolean {
    if (flake.r < 0.9) return false;
    for (const cap of this.caps.values()) {
      if (previousY >= cap.top || flake.y < cap.top || flake.x <= cap.left || flake.x >= cap.right) continue;
      if (Math.random() > 0.7) return false;
      const center = Math.floor((flake.x - cap.left) / COLUMN);
      const spread = 3;
      for (let d = -spread; d <= spread; d++) {
        const i = center + d;
        if (i < 0 || i >= cap.heights.length) continue;
        const bump = flake.r * 1.15 * Math.exp(-(d * d) / 4);
        cap.heights[i] = Math.min(MAX_DEPTH * cap.grain[i]!, cap.heights[i]! + bump);
      }
      this.capsDirty = true;
      return true;
    }
    return false;
  }

  private settle(dt: number): void {
    for (const cap of this.caps.values()) {
      const h = cap.heights;
      for (let i = 0; i < h.length; i++) {
        const limit = MAX_DEPTH * cap.grain[i]!;
        if (h[i]! < limit) h[i] = Math.min(limit, h[i]! + AMBIENT_RATE * cap.grain[i]! * dt);
      }
      for (let i = 1; i < h.length - 1; i++) h[i] = h[i]! * 0.96 + (h[i - 1]! + h[i + 1]!) * 0.02;
    }
    this.capsDirty = true;
  }

  private shiftSize(time: number): void {
    if (time >= this.nextShift) {
      this.targetScale = this.options.size * (0.7 + Math.random() * 0.85);
      this.nextShift = time + 5 + Math.random() * 4;
    }
    this.scale += (this.targetScale - this.scale) * 0.02;
  }

  private step(time: number, dt: number): void {
    const speed = 1 + this.boost;
    this.shiftSize(time);
    if (time >= this.nextMeasure) {
      this.measureColliders();
      this.nextMeasure = time + 1.2;
    }
    this.flakes = this.flakes.map((flake) => {
      const previousY = flake.y;
      flake.y += flake.v * speed * dt;
      flake.x += Math.sin(time * flake.freq + flake.phase) * flake.amp * dt * (1 + this.boost * 0.6);
      if (flake.x < -6) flake.x = this.width + 6;
      else if (flake.x > this.width + 6) flake.x = -6;
      return this.land(flake, previousY) || flake.y > this.height + 6 ? this.spawn(false) : flake;
    });
    this.settle(dt);
  }

  private paintCaps(): void {
    const g = this.capLayer.getContext("2d") as CanvasRenderingContext2D;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.width, this.height);
    for (const cap of this.caps.values()) {
      const h = cap.heights;
      const n = h.length;
      const width = cap.right - cap.left;
      const base = cap.top + 1;
      const points: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const edge = Math.min(1, Math.min(i + 0.5, n - i - 0.5) / 4);
        points.push([cap.left + (i / (n - 1)) * width, base - h[i]! * edge]);
      }
      const shade = g.createLinearGradient(0, base - MAX_DEPTH * 1.3, 0, base);
      shade.addColorStop(0, "#ffffff");
      shade.addColorStop(0.6, "#f4f8fb");
      shade.addColorStop(1, "#d9e4ee");
      g.shadowColor = "rgba(30, 50, 70, 0.3)";
      g.shadowBlur = 4;
      g.shadowOffsetY = 1.5;
      g.fillStyle = shade;
      g.beginPath();
      g.moveTo(cap.left - 2, base);
      for (const [x, y] of points) g.lineTo(x, y);
      g.lineTo(cap.right + 2, base);
      g.closePath();
      g.fill();
      g.shadowColor = "transparent";
      g.strokeStyle = "rgba(110, 140, 170, 0.35)";
      g.lineWidth = 1;
      g.beginPath();
      points.forEach(([x, y], k) => (k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();
    }
    this.capsDirty = false;
  }

  private draw(time = 0): void {
    const g = this.ctx;
    const glow = 1 + this.boost * 0.25;
    g.clearRect(0, 0, this.width, this.height);
    if (this.capsDirty && time >= this.nextCapPaint) {
      this.paintCaps();
      this.nextCapPaint = time + 0.2;
    }
    g.drawImage(this.capLayer, 0, 0, this.width, this.height);
    for (const f of this.flakes) {
      g.globalAlpha = Math.min(1, f.a * glow);
      const d = f.r * 4;
      g.drawImage(this.sprite, f.x - d / 2, f.y - d / 2, d, d);
    }
    g.globalAlpha = 1;
  }

  private frame = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    this.step(now / 1000, dt);
    this.draw(now / 1000);
    this.frameId = requestAnimationFrame(this.frame);
  };

  private static makeSprite(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const size = 32;
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d") as CanvasRenderingContext2D;
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.42, "#ffffff");
    gradient.addColorStop(0.58, "rgba(150, 178, 205, 0.55)");
    gradient.addColorStop(1, "rgba(150, 178, 205, 0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return canvas;
  }
}
