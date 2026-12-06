import type { RevealMode } from "../api/types";
import { useI18n } from "../i18n/I18nProvider";
import { Icon } from "../ui/Icon";

export const REVEAL_MODES: readonly RevealMode[] = ["exchange", "manual", "never"];

const TITLES = { exchange: "reveal.exchange", manual: "reveal.manual", never: "reveal.never" } as const;
const HINTS = { exchange: "reveal.exchangeHint", manual: "reveal.manualHint", never: "reveal.neverHint" } as const;
export const REVEAL_FACTS = { exchange: "reveal.factExchange", manual: "reveal.factManual", never: "reveal.factNever" } as const;

interface RevealChoiceProps {
  value: RevealMode;
  onChange(mode: RevealMode): void;
  exchangeAt: string;
  disabled?: boolean;
}

export function RevealChoice({ value, onChange, exchangeAt, disabled }: RevealChoiceProps) {
  const { i18n } = useI18n();
  return (
    <div className="ios-list pairs-mode" role="radiogroup" aria-label={i18n.t("reveal.title")}>
      {REVEAL_MODES.map((mode) => (
        <button key={mode} type="button" role="radio" aria-checked={value === mode} className="line pairs-mode__item" disabled={disabled} onClick={() => onChange(mode)}>
          <span className="line__main">
            <span className="line__title block">{i18n.t(TITLES[mode])}</span>
            <span className="line__meta block">{i18n.t(HINTS[mode], { date: i18n.moment(exchangeAt) })}</span>
          </span>
          <span className="pairs-mode__mark" aria-hidden="true">
            {value === mode && <Icon name="check" size={20} />}
          </span>
        </button>
      ))}
    </div>
  );
}
