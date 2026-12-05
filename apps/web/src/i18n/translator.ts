import { en } from "./messages/en";
import { kk } from "./messages/kk";
import { ru, type MessageKey, type Messages, type Plural } from "./messages/ru";

export type Locale = "ru" | "kk" | "en";

export const LOCALES: readonly Locale[] = ["kk", "ru", "en"];

const dictionaries: Record<Locale, Messages> = { ru, kk, en };

const tags: Record<Locale, string> = { ru: "ru-RU", kk: "kk-KZ", en: "en-GB" };

type Params = Record<string, string | number>;

export class Translator {
  private readonly plurals: Intl.PluralRules;
  private readonly numbers: Intl.NumberFormat;

  constructor(readonly locale: Locale) {
    this.plurals = new Intl.PluralRules(tags[locale]);
    this.numbers = new Intl.NumberFormat(tags[locale]);
  }

  t(key: MessageKey, params: Params = {}): string {
    const entry = dictionaries[this.locale][key] ?? ru[key];
    const text = typeof entry === "string" ? entry : this.pick(entry, Number(params.count ?? 0));
    return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ""));
  }

  has(key: string): key is MessageKey {
    return key in ru;
  }

  money(amount: number): string {
    return this.t("common.tenge", { amount: this.numbers.format(amount) });
  }

  date(value: Date | string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(tags[this.locale], { timeZone: "Asia/Almaty", ...options }).format(new Date(value));
  }

  day(value: Date | string): string {
    return this.date(value, { day: "numeric", month: "long" });
  }

  time(value: Date | string): string {
    return this.date(value, { hour: "2-digit", minute: "2-digit" });
  }

  moment(value: Date | string): string {
    return this.date(value, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  }

  fullMoment(value: Date | string): string {
    const text = this.date(value, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private pick(entry: Plural, count: number): string {
    const form = this.plurals.select(count) as keyof Plural;
    return entry[form] ?? entry.other;
  }
}
