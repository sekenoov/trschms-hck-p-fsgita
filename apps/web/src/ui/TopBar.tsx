import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMe, useNotifications, useTelegramLink } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

export type Back = { label: string; to: string } | { label: string; onClick(): void };

export function ProfileButton() {
  const { i18n } = useI18n();
  const { data: me } = useMe();
  const linked = Boolean(me?.hasTelegram);
  const link = useTelegramLink(Boolean(me) && !linked);
  const nudge = !linked && Boolean(link.data);
  return (
    <Link to="/profile" className="ibtn ibtn--me" aria-label={i18n.t(nudge ? "group.notifications" : "profile.title")}>
      {me ? <Avatar person={me} size={40} /> : <Icon name="user" />}
      {nudge && <span className="ibtn__dot" />}
    </Link>
  );
}

export function NotificationsButton() {
  const { i18n } = useI18n();
  const { data } = useNotifications();
  const unread = data?.unread ?? 0;
  return (
    <Link to="/notifications" className="ibtn ibtn--bell" aria-label={unread ? `${i18n.t("notif.title")}: ${unread}` : i18n.t("notif.title")}>
      <Icon name="bell" />
      {unread > 0 && <span className="ibtn__count tabular">{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}

function BarEnd() {
  return (
    <span className="topnav__actions">
      <NotificationsButton />
      <ProfileButton />
    </span>
  );
}

function BackButton({ back }: { back: Back }) {
  const body = (
    <>
      <Icon name="back" size={22} />
      <span>{back.label}</span>
    </>
  );
  return "to" in back ? (
    <Link to={back.to} className="topnav__back">
      {body}
    </Link>
  ) : (
    <button type="button" className="topnav__back" onClick={back.onClick}>
      {body}
    </button>
  );
}

interface TopBarProps {
  back?: Back;
  title?: string;
  end?: ReactNode;
}

export function TopBar({ back, title, end = <BarEnd /> }: TopBarProps) {
  return (
    <header className="pad topnav">
      <div className="topnav__side">{back && <BackButton back={back} />}</div>
      <span className="topnav__title">{title}</span>
      <div className="topnav__side topnav__side--end">{end}</div>
    </header>
  );
}
