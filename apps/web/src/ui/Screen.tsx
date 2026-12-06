import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Snowfall } from "./effects/snowfall";

export type Theme = "spruce" | "cranberry" | "cocoa" | "midnight" | "night";

const SnowContext = createContext<Snowfall | null>(null);

export const useSnow = () => useContext(SnowContext);

interface ScreenProps {
  theme: Theme;
  snow?: number;
  className?: string;
  children: ReactNode;
}

export function Screen({ theme, snow = 0, className = "", children }: ScreenProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [snowfall, setSnowfall] = useState<Snowfall | null>(null);

  useEffect(() => {
    if (!snow || !host.current || !canvas.current) return;
    const instance = new Snowfall(canvas.current, host.current, "#ffffff", snow);
    instance.start();
    setSnowfall(instance);
    const remeasure = window.setTimeout(() => instance.measureColliders(), 400);
    return () => {
      window.clearTimeout(remeasure);
      instance.destroy();
      setSnowfall(null);
    };
  }, [snow]);

  return (
    <SnowContext.Provider value={snowfall}>
      <div ref={host} className={`screen theme-${theme} ${className}`}>
        {snow > 0 && <canvas ref={canvas} className="screen__snow" aria-hidden="true" />}
        {children}
      </div>
    </SnowContext.Provider>
  );
}
