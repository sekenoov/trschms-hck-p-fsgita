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

interface Settled {
  x: number;
  y: number;
  r: number;
  a: number;
  life: number;
}

interface Collider {
  top: number;
  left: number;
  right: number;
}

const LAYERS: readonly Layer[] = [
  { share: 0.55, radius: [0.6, 1.1], speed: [10, 18], alpha: 0.35, sway: 6 },
  { share: 0.32, radius: [1.1, 1.9], speed: [22, 34], alpha: 0.6, sway: 10 },
  { share: 0.13, radius: [2, 3.1], speed: [40, 58], alpha: 0.9, sway: 14 },
];

const between = ([min, max]: [number, number]) => min + Math.random() * (max - min);

export class Snowfall {
  boost = 0;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprite: HTMLCanvasElement;
  private flakes: Flake[] = [];
  private settled: Settled[] = [];
  private colliders: Collider[] = [];
  private width = 0;
  private height = 0;
  private running = false;
  private last = 0;
  private frameId = 0;
  private readonly observer: ResizeObserver;
  private readonly reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly host: HTMLElement,
    color: string,
    private readonly density: number,
  ) {
    this.ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.sprite = Snowfall.makeSprite(color);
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
    this.colliders = [...this.host.querySelectorAll<HTMLElement>("[data-catch-snow]")].map((el) => {
      const r = el.getBoundingClientRect();
      const inset = Math.min(r.height / 2, 20);
      return { top: r.top - box.top, left: r.left - box.left + inset, right: r.right - box.left - inset };
    });
  }

  private onVisibility = () => (document.hidden ? this.stop() : this.start());

  private resize(): void {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.width = this.host.clientWidth;
    this.height = this.host.clientHeight;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round((this.width * this.height) / 3650 * this.density);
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
      y: anywhere ? Math.random() * this.height : -4,
      r: between(spec.radius),
      v: between(spec.speed),
      a: spec.alpha * (0.7 + Math.random() * 0.3),
      amp: spec.sway * (0.5 + Math.random()),
      freq: 0.4 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
    };
  }

  private catchFlake(flake: Flake, previousY: number): boolean {
    if (flake.layer === 0 || this.settled.length > 40) return false;
    for (const c of this.colliders) {
      if (previousY < c.top && flake.y >= c.top && flake.x > c.left && flake.x < c.right && Math.random() < 0.55) {
        const r = flake.r * 1.25;
        this.settled.push({ x: flake.x, y: c.top - r * 0.95, r, a: Math.min(1, flake.a + 0.1), life: 4 + Math.random() * 5 });
        return true;
      }
    }
    return false;
  }

  private step(time: number, dt: number): void {
    const speed = 1 + this.boost;
    this.flakes = this.flakes.map((flake) => {
      const previousY = flake.y;
      flake.y += flake.v * speed * dt;
      flake.x += Math.sin(time * flake.freq + flake.phase) * flake.amp * dt * (1 + this.boost * 0.6);
      if (flake.x < -4) flake.x = this.width + 4;
      else if (flake.x > this.width + 4) flake.x = -4;
      return this.catchFlake(flake, previousY) || flake.y > this.height + 4 ? this.spawn(false) : flake;
    });
    this.settled = this.settled.filter((s) => (s.life -= dt) > 0);
  }

  private draw(): void {
    const g = this.ctx;
    const glow = 1 + this.boost * 0.25;
    g.clearRect(0, 0, this.width, this.height);
    for (const f of this.flakes) {
      g.globalAlpha = Math.min(1, f.a * glow);
      const d = f.r * 4;
      g.drawImage(this.sprite, f.x - d / 2, f.y - d / 2, d, d);
    }
    for (const s of this.settled) {
      g.globalAlpha = s.a * Math.min(1, s.life / 1.6);
      const d = s.r * 4.4;
      g.drawImage(this.sprite, s.x - d / 2, s.y - d / 2, d, d);
    }
    g.globalAlpha = 1;
  }

  private frame = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    this.step(now / 1000, dt);
    this.draw();
    this.frameId = requestAnimationFrame(this.frame);
  };

  private static makeSprite(color: string): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const size = 32;
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d") as CanvasRenderingContext2D;
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.45, color);
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return canvas;
  }
}
