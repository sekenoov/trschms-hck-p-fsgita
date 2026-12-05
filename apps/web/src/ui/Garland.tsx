import { useMemo } from "react";

const WIDTH = 390;
const SAG = 26;
const TOP = 6;

const yAt = (x: number) => TOP + SAG * Math.sin((Math.PI * x) / WIDTH);

export function Garland({ bulbs = 13 }: { bulbs?: number }) {
  const lights = useMemo(
    () =>
      Array.from({ length: bulbs }, (_, i) => {
        const x = (WIDTH * (i + 0.5)) / bulbs;
        return { x, y: yAt(x) + 3, d: 2.2 + Math.random() * 2.4, delay: -Math.random() * 4 };
      }),
    [bulbs],
  );
  const path = useMemo(
    () =>
      Array.from({ length: 41 }, (_, i) => {
        const x = (WIDTH * i) / 40;
        return `${i ? "L" : "M"}${x.toFixed(1)} ${yAt(x).toFixed(1)}`;
      }).join(" "),
    [],
  );

  return (
    <div className="garland" aria-hidden="true">
      <svg viewBox={`0 0 ${WIDTH} 44`} preserveAspectRatio="none">
        <path d={path} fill="none" stroke="rgba(10,20,14,.55)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {lights.map((b, i) => (
        <i
          key={i}
          className="bulb"
          style={{ left: `${(b.x / WIDTH) * 100}%`, top: b.y, animationDuration: `${b.d}s`, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}

export function LightsRow({ count = 9 }: { count?: number }) {
  const lights = useMemo(() => Array.from({ length: count }, () => ({ d: 2.2 + Math.random() * 2.4, delay: -Math.random() * 4 })), [count]);
  return (
    <span className="lights" aria-hidden="true">
      {lights.map((l, i) => (
        <i key={i} style={{ animationDuration: `${l.d}s`, animationDelay: `${l.delay}s` }} />
      ))}
    </span>
  );
}
