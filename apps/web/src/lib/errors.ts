import { ApiError } from "../api/client";
import type { Translator } from "../i18n/translator";

export function errorText(i18n: Translator, error: unknown): string | undefined {
  if (!error) return undefined;
  const code = error instanceof ApiError ? `error.${error.code}` : "";
  return i18n.has(code) ? i18n.t(code) : i18n.t("common.error");
}
