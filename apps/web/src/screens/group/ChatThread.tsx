import { Fragment, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useChat, useChats, useRecipient, useSanta, useSendMessage, useSetReceived } from "../../api/group-hooks";
import type { ChatMessage, ChatWith } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { errorText } from "../../lib/errors";
import { Avatar, SantaAvatar } from "../../ui/Avatar";
import { Notice } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import { Screen } from "../../ui/Screen";
import { useGroupView } from "./group-view";
import "./group.css";

const GROUP_GAP = 5 * 60_000;

function dayLabel(i18n: ReturnType<typeof useI18n>["i18n"], iso: string): string {
  const today = i18n.day(new Date());
  const yesterday = i18n.day(new Date(Date.now() - 86_400_000));
  const day = i18n.day(iso);
  if (day === today) return i18n.t("chat.today");
  if (day === yesterday) return i18n.t("chat.yesterday");
  return day;
}

function Bubble({ message, tail }: { message: ChatMessage; tail: boolean }) {
  const { i18n } = useI18n();
  return (
    <div className={`msg ${message.mine ? "msg--out" : "msg--in"} ${tail ? "msg--tail" : ""}`}>
      {message.body}
      <time className="tabular">
        {i18n.time(message.createdAt)}
        {message.mine && (
          <>
            <Icon name={message.read ? "checks" : "check"} size={14} />
            <span className="visually-hidden">{i18n.t(message.read ? "chat.read" : "chat.sent")}</span>
          </>
        )}
      </time>
    </div>
  );
}

function Feed({ messages, service }: { messages: ChatMessage[]; service: string }) {
  const { i18n } = useI18n();
  const feed = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight });
  }, [messages.length]);

  return (
    <div ref={feed} className="feed" aria-live="polite">
      <div className="feed__inner">
        <p className="feed__service">{service}</p>
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const newDay = !prev || i18n.day(prev.createdAt) !== i18n.day(m.createdAt);
          const tail = !next || next.mine !== m.mine || new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() > GROUP_GAP || i18n.day(next.createdAt) !== i18n.day(m.createdAt);
          return (
            <Fragment key={m.id}>
              {newDay && <span className="feed__pill">{dayLabel(i18n, m.createdAt)}</span>}
              <Bubble message={m} tail={tail} />
              {tail && <span className="feed__gap" />}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

function Composer({ chatWith }: { chatWith: ChatWith }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const send = useSendMessage(view.id, chatWith);
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    send.mutate(body, { onError: () => setText((current) => current || body) });
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form className="composer" onSubmit={submit} data-catch-snow>
      {send.error && <Notice>{errorText(i18n, send.error)}</Notice>}
      <div className="composer__row">
        <textarea
          ref={area}
          className="composer__field"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder={i18n.t("chat.placeholder")}
          aria-label={i18n.t("chat.placeholder")}
          maxLength={2000}
        />
        <button type="submit" className="composer__send" aria-label={i18n.t("chat.send")} disabled={!text.trim()}>
          <Icon name="send" />
        </button>
      </div>
    </form>
  );
}

function SantaStatus() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data } = useSanta(view.id, true);
  const received = useSetReceived(view.id);
  const [thanks, setThanks] = useState("");
  if (!data) return null;

  const submitThanks = (event: FormEvent) => {
    event.preventDefault();
    if (thanks.trim()) received.mutate({ received: true, thanks: thanks.trim() });
  };

  return (
    <div className="pinned">
      <span className="pinned__icon">
        <Icon name="gift" size={20} />
      </span>
      <div className="pinned__main">
        <b>{i18n.t(data.receivedAt ? "chat.received" : data.bought ? "chat.santaBought" : "chat.santaBuying")}</b>
        {data.receivedAt && data.thanks && <span>{i18n.t("chat.thanksSent")}</span>}
        {data.receivedAt && !data.thanks && (
          <form className="pinned__thanks" onSubmit={submitThanks}>
            <input value={thanks} onChange={(e) => setThanks(e.target.value)} placeholder={i18n.t("chat.thanksPlaceholder")} aria-label={i18n.t("chat.thanksPlaceholder")} maxLength={500} />
            <button type="submit" className="chip-btn chip-btn--accent" disabled={!thanks.trim() || received.isPending}>
              {i18n.t("chat.sendThanks")}
            </button>
          </form>
        )}
      </div>
      {!data.receivedAt && (
        <button type="button" className="chip-btn chip-btn--accent" onClick={() => received.mutate({ received: true })} disabled={received.isPending}>
          {i18n.t("chat.gotGift")}
        </button>
      )}
    </div>
  );
}

export function ChatThread() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const params = useParams();
  const chatWith = params.with === "recipient" ? "recipient" : "santa";
  const other: ChatWith = chatWith === "santa" ? "recipient" : "santa";
  const messages = useChat(view.id, chatWith);
  const chats = useChats(view.id, !view.open);
  const santa = useSanta(view.id, !view.open && chatWith === "santa");
  const recipient = useRecipient(view.id, !view.open && chatWith === "recipient");

  if (view.open) return <Navigate to={view.path("chat")} replace />;

  const receiver = recipient.data?.receiver;
  const otherUnread = chats.data?.[other].unread ?? 0;
  const title = chatWith === "santa" ? i18n.t("chat.santa") : (receiver?.name ?? "");
  const service =
    chatWith === "santa"
      ? view.details.reveal === "exchange"
        ? i18n.t("chat.serviceSanta", { date: i18n.day(view.details.exchangeAt) })
        : view.details.reveal === "manual"
          ? i18n.t("chat.serviceSantaManual")
          : i18n.t("chat.serviceSantaNever")
      : i18n.t("chat.serviceRecipient");

  return (
    <Screen theme="night" snow={0.45} className="thread">
      <header className="thread__head">
        <Link to={view.path("chat")} className="thread__back">
          <Icon name="back" size={22} />
          <span>{i18n.t("chat.title")}</span>
          {otherUnread > 0 && <em className="tabular">{otherUnread}</em>}
        </Link>
        <div className="thread__title">
          <b>{title}</b>
          <span>{i18n.t(chatWith === "santa" ? "chat.santaSub" : "chat.recipientSub")}</span>
        </div>
        {chatWith === "santa" ? <SantaAvatar value={santa.data?.santaAvatar ?? "moroz"} size={40} /> : receiver && <Avatar person={view.person(receiver)} size={40} />}
      </header>
      {chatWith === "santa" && <SantaStatus />}
      <Feed messages={messages.data ?? []} service={service} />
      <Composer chatWith={chatWith} />
    </Screen>
  );
}
