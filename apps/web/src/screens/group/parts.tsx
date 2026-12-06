import type { ReactNode } from "react";
import { useChats } from "../../api/group-hooks";
import type { WishlistItem } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { hostOf, STORE_NAMES, storeOf } from "../../lib/stores";
import { TopBar } from "../../ui/TopBar";
import { Dock } from "../../ui/Dock";
import { Icon } from "../../ui/Icon";
import { Screen, type Theme } from "../../ui/Screen";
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
    { to: view.path("chat"), icon: "chat" as const, label: i18n.t("tabs.chat"), badge: unread },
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

export function GroupHeader() {
  const { i18n } = useI18n();
  const view = useGroupView();
  return <TopBar back={{ to: "/", label: i18n.t("nav.groups") }} title={view.details.name} />;
}

function itemFacts(item: WishlistItem): string {
  const store = storeOf(item.url);
  return [store ? STORE_NAMES[store] : hostOf(item.url), item.note].filter(Boolean).join(", ");
}

export function GiftCard({ item, onEdit }: { item: WishlistItem; onEdit?(): void }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const store = storeOf(item.url);
  const body = (
    <>
      <span className={`gift__tile gift__tile--${item.imageUrl ? "photo" : (store ?? "none")}`} aria-hidden="true">
        {item.imageUrl ? (
          <img className="gift__photo" src={item.imageUrl} alt="" referrerPolicy="no-referrer" loading="lazy" />
        ) : store ? (
          <img src={`/img/stores/${store}.png`} alt="" />
        ) : (
          <Icon name="gift" size={24} />
        )}
      </span>
      <span className="gift__main">
        <span className="gift__title">{item.title}</span>
        {item.price !== null && item.price > view.details.budget && <span className="gift__over">{i18n.t("wishlist.overBudget")}</span>}
        {(item.price || itemFacts(item)) && (
          <span className="gift__meta">
            {item.price ? <b>{i18n.money(item.price)}</b> : null}
            {item.price && itemFacts(item) ? ", " : null}
            {itemFacts(item)}
          </span>
        )}
      </span>
    </>
  );
  if (onEdit) {
    return (
      <button type="button" className="gift" onClick={onEdit}>
        {body}
        <Icon name="chevronRight" className="gift__end" />
      </button>
    );
  }
  if (item.url) {
    return (
      <a className="gift" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`${item.title}, ${i18n.t("recipient.open")}`}>
        {body}
        <Icon name="external" className="gift__end" />
      </a>
    );
  }
  return <div className="gift">{body}</div>;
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

export function FactLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="line line--fact">
      <span className="line__main line__meta">{label}</span>
      <span className="line__title tabular">{value}</span>
    </div>
  );
}
