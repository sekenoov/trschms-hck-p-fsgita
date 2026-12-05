import { useUpdateMe } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { LOCALES, type Locale } from "../i18n/translator";

const NAMES: Record<Locale, string> = { kk: "Қаз", ru: "Рус", en: "Eng" };

export function LanguageSwitch({ persist = false }: { persist?: boolean }) {
  const { i18n, setLocale } = useI18n();
  const update = useUpdateMe();

  const choose = (locale: Locale) => {
    setLocale(locale);
    if (persist) update.mutate({ locale });
  };

  return (
    <div className="segmented" role="radiogroup" aria-label={i18n.t("profile.language")}>
      {LOCALES.map((locale) => (
        <button key={locale} role="radio" aria-checked={i18n.locale === locale} className="segmented__item" onClick={() => choose(locale)} type="button">
          {NAMES[locale]}
        </button>
      ))}
    </div>
  );
}
