import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useMarkNotificationsRead, useNotifications } from "../api/hooks";
import type { AppNotification } from "../api/types";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/messages/ru";
import type { Translator } from "../i18n/translator";
import { Drift } from "../ui/Drift";
import { Icon, type IconName } from "../ui/Icon";
import { Screen } from "../ui/Screen";
import { TopBar } from "../ui/TopBar";
import { stamp } from "./group/ChatList";

interface Kind {
  icon: IconName;
  path: string;
}

const KINDS: Record<string, Kind> = {
  draw_done: { icon: "slip", path: "" },
  reminder: { icon: "bell", path: "/recipient" },
  exchange_soon: { icon: "calendar", path: "" },
  member_joined: { icon: "users", path: "/group" },
  wishlist_needed: { icon: "list", path: "/wishlist" },
  wishlists_missing: { icon: "list", path: "/group" },
  buy_soon: { icon: "gift", path: "/recipient" },
  receive_check: { icon: "gift", path: "/chat/santa" },
};

function describe(i18n: Translator, item: AppNotification): string {
  const p = item.params;
  const at = (p.exchangeAt ?? p.drawAt) as string | undefined;
  const key = `notif.${item.kind}`;
  if (!i18n.has(key)) return item.groupName ?? "";
  return i18n.t(key as MessageKey, {
    date: at ? i18n.moment(at) : "",
    budget: typeof p.budget === "number" ? i18n.money(p.budget) : "",
    name: String(p.memberName ?? ""),
    names: Array.isArray(p.names) ? p.names.join(", ") : "",
  });
}

function Row({ item }: { item: AppNotification }) {
  const { i18n } = useI18n();
  const kind = KINDS[item.kind] ?? { icon: "bell" as const, path: "" };
  const body = (
    <>
      <span className="notif__icon" aria-hidden="true">
        <Icon name={kind.icon} size={18} />
      </span>
      <span className="line__main">
        <span className="notif__text block">{describe(i18n, item)}</span>
        <span className="line__meta block">
          {item.groupName ? `${item.groupName}, ` : ""}
          {stamp(i18n, item.createdAt)}
        </span>
      </span>
    </>
  );
  const className = `line notif ${item.read ? "" : "notif--unread"}`;
  return item.groupId ? (
    <Link to={`/g/${item.groupId}${kind.path}`} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function NotificationsScreen() {
  const { i18n } = useI18n();
  const { data, isLoading } = useNotifications();
  const markRead = useMarkNotificationsRead();
  const unread = data?.unread ?? 0;

  useEffect(() => {
    if (unread === 0) return;
    const timer = window.setTimeout(() => markRead.mutate(), 1500);
    return () => window.clearTimeout(timer);
  }, [unread]);

  return (
    <Screen theme="night" snow={0.6}>
      <TopBar back={{ label: i18n.t("nav.groups"), to: "/" }} end={null} />
      <h1 className="pad title-xl hero-title">{i18n.t("notif.title")}</h1>
      <Drift>
        <div className="pad">
          {isLoading && <p className="muted">{i18n.t("common.loading")}</p>}
          {data && data.items.length === 0 && <p className="notif-empty muted">{i18n.t("notif.empty")}</p>}
          {data && data.items.length > 0 && (
            <div className="ios-list">
              {data.items.map((item) => (
                <Row key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </Drift>
    </Screen>
  );
}
