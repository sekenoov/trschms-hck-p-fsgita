import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSnowEnabled } from "../lib/snow-setting";
import { Snowfall } from "./effects/snowfall";

export type Theme = "spruce" | "cranberry" | "cocoa" | "midnight" | "night";

const SnowContext = createContext<Snowfall | null>(null);

export const useSnow = () => useContext(SnowContext);

const FLAKE_SIZE: Record<Theme, number> = { spruce: 1, cranberry: 1.25, cocoa: 1.1, midnight: 0.85, night: 0.9 };

interface ScreenProps {
  theme: Theme;
  snow?: number;
  flakes?: number;
  className?: string;
  children: ReactNode;
}

export function Screen({ theme, snow = 0.7, flakes, className = "", children }: ScreenProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [snowfall, setSnowfall] = useState<Snowfall | null>(null);
  const enabled = useSnowEnabled();
  const active = enabled && snow > 0;
  const size = flakes ?? FLAKE_SIZE[theme];

  useEffect(() => {
    if (!active || !host.current || !canvas.current) return;
    const instance = new Snowfall(canvas.current, host.current, { density: snow, size });
    instance.start();
    setSnowfall(instance);
    const remeasure = window.setTimeout(() => instance.measureColliders(), 400);
    return () => {
      window.clearTimeout(remeasure);
      instance.destroy();
      setSnowfall(null);
    };
  }, [active, snow, size]);

  return (
    <SnowContext.Provider value={snowfall}>
      <div ref={host} className={`screen theme-${theme} ${className}`}>
        {active && <canvas ref={canvas} className="screen__snow" aria-hidden="true" />}
        {children}
      </div>
    </SnowContext.Provider>
  );
}
