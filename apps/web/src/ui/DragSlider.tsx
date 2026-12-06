import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

interface DragSliderProps {
  label: string;
  knob: ReactNode;
  on?: boolean;
  momentary?: boolean;
  onProgress?(progress: number): void;
  onComplete(next: boolean): void;
  doneFace?: ReactNode;
  className?: string;
  disabled?: boolean;
}

const EDGE = 6;

export function DragSlider({ label, knob, on = false, momentary = false, onProgress, onComplete, doneFace, className = "", disabled }: DragSliderProps) {
  const track = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; base: number } | null>(null);
  const [progress, setProgress] = useState(on ? 1 : 0);
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false);

  const range = useCallback(() => {
    const t = track.current;
    const k = knobRef.current;
    return t && k ? t.clientWidth - k.offsetWidth - EDGE * 2 : 1;
  }, []);

  useEffect(() => {
    if (!drag.current) setProgress(on ? 1 : 0);
  }, [on]);

  const report = useCallback(
    (value: number) => {
      setProgress(value);
      onProgress?.(on ? 1 - value : value);
    },
    [on, onProgress],
  );

  const finish = useCallback(
    (value: number) => {
      const flip = on ? value < 0.1 : value > 0.9;
      const resting = momentary ? 0 : flip ? (on ? 0 : 1) : on ? 1 : 0;
      setDragging(false);
      report(resting);
      onProgress?.(0);
      if (flip) onComplete(momentary ? true : !on);
    },
    [momentary, on, onComplete, onProgress, report],
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { start: event.clientX, base: on ? range() : 0 };
    setDragging(true);
    setTouched(true);
  };

  const position = (clientX: number) => {
    const d = drag.current;
    if (!d) return 0;
    return Math.min(1, Math.max(0, (d.base + clientX - d.start) / range()));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current) report(position(event.clientX));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const value = position(event.clientX);
    drag.current = null;
    finish(value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    setTouched(true);
    finish(on ? 0 : 1);
  };

  const style = {
    "--kx": `${progress * range()}px`,
    "--sp": progress.toFixed(3),
    "--fx": track.current ? ((progress * range() + (knobRef.current?.offsetWidth ?? 52) + EDGE) / track.current.clientWidth).toFixed(4) : 0,
  } as CSSProperties;

  return (
    <div
      ref={track}
      className={`slider ${on ? "slider--on" : ""} ${dragging ? "slider--dragging" : "slider--settle"} ${touched ? "slider--touched" : ""} ${className}`}
      style={style}
      data-catch-snow
    >
      <div className="slider__fill" />
      <div className="slider__label" aria-hidden="true">
        <span>{label}</span>
        <span className="slider__hint">
          <i />
          <i />
          <i />
        </span>
      </div>
      {doneFace && <div className="slider__done">{doneFace}</div>}
      <div
        ref={knobRef}
        className="slider__knob"
        role="switch"
        aria-checked={on}
        aria-label={label}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        {knob}
      </div>
    </div>
  );
}
