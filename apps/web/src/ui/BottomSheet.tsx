import { useEffect, useRef, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { Icon } from "./Icon";

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose(): void;
  children: ReactNode;
}

export function BottomSheet({ open, title, onClose, children }: BottomSheetProps) {
  const { i18n } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      el.querySelector<HTMLElement>("input, textarea")?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog ref={dialog} className="bsheet" aria-label={title} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bsheet__body">
        <span className="bsheet__handle" aria-hidden="true" />
        <div className="bsheet__head">
          <h2 className="bsheet__title">{title}</h2>
          <button type="button" className="bsheet__close" aria-label={i18n.t("common.close")} onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}
