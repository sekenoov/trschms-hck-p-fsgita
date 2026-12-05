import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useChats } from "../../api/group-hooks";
import { useTelegramLink } from "../../api/hooks";
import type { WishlistItem } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { hostOf, STORE_NAMES, storeOf } from "../../lib/stores";
import { initials } from "../../ui/Avatar";
import { Dock } from "../../ui/Dock";
import { Icon } from "../../ui/Icon";
import { Screen, type Theme } from "../../ui/Screen";
import { StoreIcon } from "../../ui/StoreIcon";
import { useGroupView } from "./group-view";

interface TabScreenProps {
  theme: Theme;
  snow?: number;
  className?: string;
  children: ReactNode;
}

export function TabScreen({ theme, snow, className, children }: TabScreenProps) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const chats = useChats(view.id, !view.open);
  const unread = (chats.data?.santa.unread ?? 0) + (chats.data?.recipient.unread ?? 0);
  const items = [
    { to: view.path(), end: true, icon: "gift" as const, label: i18n.t("tabs.exchange") },
    { to: view.path("chat"), icon: "chat" as const, label: i18n.t("tabs.chat"), badge: unread > 0 },
    { to: view.path("wishlist"), icon: "list" as const, label: i18n.t("tabs.wishlist") },
    { to: view.path("group"), icon: "users" as const, label: i18n.t("tabs.group") },
  ];
  return (
    <Screen theme={theme} snow={snow} className={className}>
      {children}
      <div className="dock-space" />
      <Dock items={items} label={view.details.name} />
    </Screen>
  );
}

function NotificationsBell() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const link = useTelegramLink(!view.me.hasTelegram);
  if (view.me.hasTelegram || !link.data) return null;
  return (
    <Link to="/profile" className="ibtn" aria-label={i18n.t("group.notifications")}>
      <Icon name="bell" />
      <span className="ibtn__dot" />
    </Link>
  );
}

export function GroupHeader({ end = <NotificationsBell /> }: { end?: ReactNode }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <header className="pad ghead">
      <Link to="/profile" className="ghead__me" aria-label={i18n.t("profile.title")}>
        {initials(view.me.name)}
      </Link>
      <Link to="/" className="ghead__group" aria-label={i18n.t("group.allGroups")}>
        <span className="kicker">{i18n.t(view.isOwner ? "group.organizer" : "group.kicker")}</span>
        <span className="ghead__name">
          <span>{view.details.name}</span>
          <Icon name="chevronDown" size={18} />
        </span>
      </Link>
      {end}
    </header>
  );
}

function itemMeta(i18n: ReturnType<typeof useI18n>["i18n"], item: WishlistItem): string {
  const store = storeOf(item.url);
  return [store ? STORE_NAMES[store] : hostOf(item.url), item.price ? i18n.money(item.price) : null].filter(Boolean).join(", ");
}

export function ItemLine({ item, onEdit }: { item: WishlistItem; onEdit?(): void }) {
  const { i18n } = useI18n();
  const meta = itemMeta(i18n, item);
  const body = (
    <>
      <StoreIcon url={item.url} />
      <span className="line__main">
        <span className="line__title">{item.title}</span>
        {meta && <span className="line__meta block">{meta}</span>}
        {item.note && <span className="line__meta block">{item.note}</span>}
      </span>
    </>
  );
  if (onEdit) {
    return (
      <button type="button" className="line line--button" onClick={onEdit}>
        {body}
        <Icon name="chevronRight" className="line__end" />
      </button>
    );
  }
  if (item.url) {
    return (
      <a className="line" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`${item.title}, ${i18n.t("recipient.open")}`}>
        {body}
        <Icon name="external" className="line__end" />
      </a>
    );
  }
  return <div className="line">{body}</div>;
}

export interface Segment {
  value: number;
  tone: "spruce" | "gold";
}

export function ProgressBar({ total, segments, label }: { total: number; segments: Segment[]; label: string }) {
  return (
    <div className="pbar" role="img" aria-label={label}>
      {segments.map((s) => (
        <i key={s.tone} className={`pbar__${s.tone}`} style={{ width: `${total ? (s.value / total) * 100 : 0}%` }} />
      ))}
    </div>
  );
}

export function BigStat({ label, value, total }: { label: string; value: number; total: number }) {
  const { i18n } = useI18n();
  return (
    <div className="pad bigstat">
      <span className="bigstat__label">{label}</span>
      <b className="tabular">
        {value} <small>{i18n.t("group.of", { total })}</small>
      </b>
    </div>
  );
}

export function FactLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="line line--fact">
      <span className="line__main line__meta">{label}</span>
      <span className="line__title tabular">{value}</span>
    </div>
  );
}
