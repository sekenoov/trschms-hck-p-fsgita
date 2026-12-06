import { useEffect, useRef, useState } from "react";
import { useTelegramWebLogin, type TelegramLoginStart } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { miniApp } from "../lib/telegram";
import { Button, Notice } from "../ui/controls";
import { Icon } from "../ui/Icon";

const POLL_MS = 2000;

export function TelegramLogin() {
  const { i18n } = useI18n();
  const { start, poll } = useTelegramWebLogin();
  const [session, setSession] = useState<TelegramLoginStart | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session) panel.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [session]);

  useEffect(() => {
    if (!session) return;
    let stopped = false;
    const timer = window.setInterval(async () => {
      try {
        if ((await poll(session.token)) || stopped) window.clearInterval(timer);
      } catch (error) {
        window.clearInterval(timer);
        setSession(null);
        setFailure(error);
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [session]);

  if (miniApp) return null;

  const begin = () => {
    setFailure(null);
    start.mutate(undefined, { onSuccess: setSession, onError: setFailure });
  };

  if (session) {
    return (
      <div ref={panel} className="tglogin" aria-live="polite">
        <span className="tglogin__label">{i18n.t("auth.telegramCode")}</span>
        <b className="tglogin__code tabular">{session.code}</b>
        <p className="tglogin__hint">{i18n.t("auth.telegramWait")}</p>
        <a className="btn btn--primary tglogin__open" href={session.url} target="_blank" rel="noopener noreferrer">
          <Icon name="telegram" size={20} />
          <span>{i18n.t("auth.telegramOpen")}</span>
        </a>
        <p className="tglogin__wait">
          <span className="field__spinner" aria-hidden="true" />
          {i18n.t("auth.telegramWaiting")}
        </p>
        <Button type="button" variant="ghost" onClick={() => setSession(null)}>
          {i18n.t("common.cancel")}
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="auth__or">
        <span>{i18n.t("auth.or")}</span>
      </div>
      {Boolean(failure) && <Notice>{errorText(i18n, failure)}</Notice>}
      <Button type="button" variant="soft" icon="telegram" onClick={begin} busy={start.isPending}>
        {i18n.t("auth.telegram")}
      </Button>
    </>
  );
}
