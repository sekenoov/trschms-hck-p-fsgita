import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

export interface ToastMessage {
  title: string;
  note?: string;
  seconds?: number;
  ring?: boolean;
}

interface ShownToast extends ToastMessage {
  id: number;
  seconds: number;
}

export function useToast() {
  const [toast, setToast] = useState<ShownToast | null>(null);
  const show = useCallback((message: ToastMessage) => setToast({ seconds: 3, ...message, id: Date.now() }), []);
  const hide = useCallback(() => setToast(null), []);
  return { toast, show, hide };
}

export function Toast({ toast, onClose }: { toast: ShownToast | null; onClose(): void }) {
  const last = useRef<ShownToast | null>(null);
  const [left, setLeft] = useState(0);
  if (toast) last.current = toast;

  useEffect(() => {
    if (!toast) return;
    const end = Date.now() + toast.seconds * 1000;
    setLeft(toast.seconds);
    const tick = window.setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 200);
    const close = window.setTimeout(onClose, toast.seconds * 1000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(close);
    };
  }, [toast, onClose]);

  const shown = last.current;
  return (
    <div className={`toast ${toast ? "toast--show" : ""}`} role="status" aria-live="polite">
      {shown && (
        <>
          {shown.ring && (
            <span key={shown.id} className="toast__ring" style={{ "--toast-s": `${shown.seconds}s` } as CSSProperties} aria-hidden="true">
              <svg viewBox="0 0 28 28">
                <circle className="toast__track" cx="14" cy="14" r="11" />
                <circle className="toast__arc" cx="14" cy="14" r="11" />
              </svg>
              <b className="tabular">{left}</b>
            </span>
          )}
          <span>
            <span className="toast__title">{shown.title}</span>
            {shown.note && <span className="toast__note">{shown.note}</span>}
          </span>
        </>
      )}
    </div>
  );
}
