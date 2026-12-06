import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { keys, useMe, useTelegramLink, useUnlinkTelegram } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { Notice } from "../ui/controls";
import { Icon } from "../ui/Icon";

const WAIT_MS = 3000;
const WAIT_LIMIT = 40;

function useWaitForLink(waiting: boolean, linked: boolean) {
  const client = useQueryClient();
  useEffect(() => {
    if (!waiting || linked) return;
    let left = WAIT_LIMIT;
    const id = window.setInterval(() => {
      client.invalidateQueries({ queryKey: keys.me });
      if (--left <= 0) window.clearInterval(id);
    }, WAIT_MS);
    return () => window.clearInterval(id);
  }, [waiting, linked, client]);
}

export function TelegramSection() {
  const { i18n } = useI18n();
  const { data: me } = useMe();
  const linked = Boolean(me?.hasTelegram);
  const link = useTelegramLink(!linked);
  const unlink = useUnlinkTelegram();
  const [waiting, setWaiting] = useState(false);
  useWaitForLink(waiting, linked);

  if (!linked && !link.data) return null;

  return (
    <section className="pad profile__section">
      <h2 className="title-m">{i18n.t("profile.telegram")}</h2>
      <p className="muted profile__hint">{i18n.t("profile.telegramHint")}</p>
      {linked ? (
        <div className="ios-list profile__tg">
          <div className="line">
            <span className="fav fav--glyph">
              <Icon name="check" size={18} />
            </span>
            <span className="line__main line__title">{i18n.t("profile.telegramOn")}</span>
            <button type="button" className="chip-btn" onClick={() => unlink.mutate()} disabled={unlink.isPending}>
              {i18n.t("profile.telegramOff")}
            </button>
          </div>
        </div>
      ) : (
        <div className="stack-v profile__tg">
          <a className="btn btn--soft" href={link.data} target="_blank" rel="noopener noreferrer" onClick={() => setWaiting(true)}>
            <Icon name="telegram" size={20} />
            <span>{i18n.t("profile.telegramConnect")}</span>
          </a>
          {waiting && <Notice tone="info">{i18n.t("profile.telegramWaiting")}</Notice>}
        </div>
      )}
      {unlink.error && <Notice>{errorText(i18n, unlink.error)}</Notice>}
    </section>
  );
}
