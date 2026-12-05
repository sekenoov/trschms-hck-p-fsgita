import { useEffect, useState } from "react";
import { useI18n } from "../i18n/I18nProvider";

const UNITS = ["d", "h", "m", "s"] as const;

function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86_400), h: Math.floor((s % 86_400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export function Countdown({ to }: { to: string }) {
  const { i18n } = useI18n();
  const target = new Date(to).getTime();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const parts = split(target - now);
  const labels = { d: i18n.t("time.days"), h: i18n.t("time.hours"), m: i18n.t("time.minutes"), s: i18n.t("time.seconds") };

  return (
    <div className="countdown" role="timer" aria-label={i18n.t("time.left", { d: parts.d, h: parts.h })}>
      {UNITS.map((unit, index) => (
        <div key={unit} className="countdown__group">
          {index > 0 && <span className="countdown__colon">:</span>}
          <div className="countdown__cell">
            <b className="tabular">{String(parts[unit]).padStart(2, "0")}</b>
            <span>{labels[unit]}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
