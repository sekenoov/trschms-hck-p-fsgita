import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useChats, useRecipient, useSanta } from "../../api/group-hooks";
import type { ChatSummary, ChatWith } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import type { Translator } from "../../i18n/translator";
import { Avatar, SantaAvatar } from "../../ui/Avatar";
import { useGroupView } from "./group-view";
import { GroupHeader, TabScreen } from "./parts";
import "./group.css";

export function stamp(i18n: Translator, iso: string): string {
  return i18n.day(iso) === i18n.day(new Date()) ? i18n.time(iso) : i18n.date(iso, { day: "numeric", month: "short" });
}

interface RowProps {
  to: ChatWith;
  avatar: ReactNode;
  title: string;
  role: string;
  summary?: ChatSummary;
}

function ChatRow({ to, avatar, title, role, summary }: RowProps) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const last = summary?.last;
  const preview = last ? (last.mine ? i18n.t("chat.you", { text: last.body }) : last.body) : role;
  return (
    <Link to={view.path(`chat/${to}`)} className="chatrow">
      {avatar}
      <span className="chatrow__main">
        <span className="chatrow__top">
          <b>{title}</b>
          {last && <time className="tabular">{stamp(i18n, last.createdAt)}</time>}
        </span>
        {last && <span className="chatrow__role">{role}</span>}
        <span className="chatrow__bottom">
          <span className="chatrow__text">{preview}</span>
          {summary && summary.unread > 0 && <span className="chatrow__badge tabular">{summary.unread}</span>}
        </span>
      </span>
    </Link>
  );
}

export function ChatList() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const drawn = !view.open;
  const chats = useChats(view.id, drawn);
  const santa = useSanta(view.id, drawn);
  const recipient = useRecipient(view.id, drawn);
  const receiver = recipient.data?.receiver;

  return (
    <TabScreen theme="night" snow={0.45} className="chats">
      <GroupHeader />
      <h1 className="pad title-xl chats__title">{i18n.t("chat.title")}</h1>
      {drawn ? (
        <div className="chats__list">
          <ChatRow to="santa" avatar={<SantaAvatar value={santa.data?.santaAvatar ?? "moroz"} size={56} />} title={i18n.t("chat.santa")} role={i18n.t("chat.santaSub")} summary={chats.data?.santa} />
          {receiver && (
            <ChatRow to="recipient" avatar={<Avatar person={view.person(receiver)} size={56} />} title={receiver.name} role={i18n.t("chat.recipientSub")} summary={chats.data?.recipient} />
          )}
        </div>
      ) : (
        <div className="pad chats__closed">
          <img src="/img/bauble.png" alt="" />
          <p className="title-m">{i18n.t("chat.closed")}</p>
          <p className="muted">{i18n.fullMoment(view.details.drawAt)}</p>
        </div>
      )}
    </TabScreen>
  );
}
