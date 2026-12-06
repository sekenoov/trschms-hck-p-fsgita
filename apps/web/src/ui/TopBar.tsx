import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMe, useTelegramLink } from "../api/hooks";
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

export function TopBar({ back, title, end = <ProfileButton /> }: TopBarProps) {
  return (
    <header className="pad topnav">
      <div className="topnav__side">{back && <BackButton back={back} />}</div>
      <span className="topnav__title">{title}</span>
      <div className="topnav__side topnav__side--end">{end}</div>
    </header>
  );
}
