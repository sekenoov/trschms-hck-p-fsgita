import { createContext, useCallback, useContext, useRef, type ComponentProps, type ReactNode } from "react";
import { DragSlider } from "../../ui/DragSlider";
import { Garland } from "../../ui/Garland";
import { useSnow } from "../../ui/Screen";

const StageContext = createContext<(progress: number) => void>(() => undefined);

export function Stage({ children }: { children: ReactNode }) {
  const snow = useSnow();
  const host = useRef<HTMLDivElement>(null);

  const setProgress = useCallback(
    (progress: number) => {
      host.current?.style.setProperty("--p", progress.toFixed(3));
      host.current?.classList.toggle("xch--tremble", progress > 0.6 && progress < 1);
      if (snow) snow.boost = progress * 2.6;
    },
    [snow],
  );

  return (
    <StageContext.Provider value={setProgress}>
      <div ref={host} className="xch">
        <Garland />
        {children}
      </div>
    </StageContext.Provider>
  );
}

export function StageSlider(props: Omit<ComponentProps<typeof DragSlider>, "onProgress">) {
  const setProgress = useContext(StageContext);
  return <DragSlider {...props} onProgress={setProgress} />;
}
