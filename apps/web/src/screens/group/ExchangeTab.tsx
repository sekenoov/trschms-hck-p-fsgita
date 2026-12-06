import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePairs, useRecipient, useRunDraw } from "../../api/group-hooks";
import { ApiError } from "../../api/client";
import { useI18n } from "../../i18n/I18nProvider";
import type { MessageKey } from "../../i18n/messages/ru";
import type { Translator } from "../../i18n/translator";
import { errorText } from "../../lib/errors";
import { Avatar, AvatarStack } from "../../ui/Avatar";
import { Drift } from "../../ui/Drift";
import { Button, Notice } from "../../ui/controls";
import { Countdown } from "../../ui/Countdown";
import { Icon } from "../../ui/Icon";
import { PaperSheet } from "../../ui/PaperSheet";
import { BottomSheet } from "../../ui/BottomSheet";
import { Toast, useToast } from "../../ui/Toast";
import { useGroupView, type GroupView } from "./group-view";
import { InvitePanel } from "./invite";
import { GroupHeader, TabScreen } from "./parts";
import { Stage, StageSlider } from "./stage";
import "./group.css";

interface LayoutProps {
  title: string;
  moment: { at: string; label: MessageKey; live: boolean };
  stage?: ReactNode;
  children: ReactNode;
}

function ExchangeLayout({ title, moment, stage, children }: LayoutProps) {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <TabScreen theme="spruce" snow={1}>
      <Stage>
        <GroupHeader />
        <div className="xch__stage">{stage ?? <img className="xch__hat" src="/img/hat.png" alt={i18n.t("exchange.hat")} />}</div>
        <Drift>
          <div className="pad stack-v xch__body">
            <h1 className="hello">{title}</h1>
            <p className="xch__when">
              <Icon name="calendar" size={18} />
              <span>{i18n.t(moment.label, { date: i18n.moment(moment.at) })}</span>
            </p>
            {moment.live && <Countdown to={moment.at} />}
            <div className="xch__group">
              <AvatarStack people={view.members} max={4} size={32} />
              <span className="xch__group-text">
                <b>{i18n.t("groups.members", { count: view.members.length })}</b>
                <span>{i18n.t("groups.budget", { amount: i18n.money(view.details.budget) })}</span>
              </span>
            </div>
            <div className="stack-v xch__actions">{children}</div>
          </div>
        </Drift>
      </Stage>
    </TabScreen>
  );
}

function drawErrorText(i18n: Translator, view: GroupView, error: unknown): string | undefined {
  if (error instanceof ApiError) {
    const details = (error.details ?? {}) as { givers?: string[]; receivers?: string[] };
    if (error.code === "DRAW_NO_OPTIONS") return i18n.t("draw.noOptions", { names: view.names(details.givers ?? []) });
    if (error.code === "DRAW_BLOCKED") {
      return i18n.t("draw.blocked", { givers: view.names(details.givers ?? []), receivers: view.names(details.receivers ?? []) });
    }
  }
  return errorText(i18n, error);
}

const passed = (iso: string) => Date.now() >= new Date(iso).getTime();

function MemberWaiting() {
  const { i18n } = useI18n();
  const view = useGroupView();
  if (!view.myWishlistReady) {
    return (
      <Link to={view.path("wishlist")} className="btn btn--primary" data-catch-snow>
        <Icon name="list" size={20} />
        <span>{i18n.t("exchange.fillWishlist")}</span>
      </Link>
    );
  }
  return (
    <p className="xch__note">
      <Icon name="check" size={20} />
      <span>{i18n.t("exchange.wishlistReady")}</span>
    </p>
  );
}

function OpenExchange() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const draw = useRunDraw(view.id);
  useEffect(() => localStorage.removeItem(`pulled:${view.id}:${view.me.id}`), [view.id, view.me.id]);
  const { toast, show, hide } = useToast();
  const [inviting, setInviting] = useState(false);
  const late = passed(view.details.drawAt);
  const missing = Math.max(0, 3 - view.members.length);
  const hello = late ? (view.isOwner ? "hello.lateOwner" : "hello.waitOwner") : view.isOwner ? (missing ? "hello.invite" : "hello.ready") : "hello.inGame";

  return (
    <ExchangeLayout title={i18n.t(hello, { name: view.firstName })} moment={{ at: view.details.drawAt, label: late ? "exchange.drawWas" : "exchange.toDraw", live: !late }}>
      {view.isOwner ? (
        <>
          {draw.error && <Notice>{drawErrorText(i18n, view, draw.error)}</Notice>}
          <Button variant={missing ? "primary" : "soft"} icon="share" onClick={() => setInviting(true)}>
            {i18n.t("exchange.invite")}
          </Button>
          <BottomSheet open={inviting} title={i18n.t("exchange.invite")} onClose={() => setInviting(false)}>
            <InvitePanel onToast={show} onDone={() => setInviting(false)} />
          </BottomSheet>
          <StageSlider
            label={missing ? i18n.t("exchange.needMore", { count: missing }) : i18n.t("exchange.runDraw")}
            knob={<Icon name="slip" size={24} />}
            momentary
            disabled={draw.isPending || missing > 0}
            onComplete={() => draw.mutate()}
          />
        </>
      ) : (
        <MemberWaiting />
      )}
      <Toast toast={toast} onClose={hide} />
    </ExchangeLayout>
  );
}

function usePulled(view: GroupView): [boolean, () => void] {
  const key = `pulled:${view.id}:${view.me.id}`;
  const [pulled, setPulled] = useState(() => localStorage.getItem(key) === "1");
  const mark = () => {
    localStorage.setItem(key, "1");
    setPulled(true);
  };
  return [pulled, mark];
}

function Reveal({ name, facts, onGo, onClose }: { name: string; facts: string[]; onGo(): void; onClose(): void }) {
  const { i18n } = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className={`reveal ${open ? "reveal--open" : ""}`} role="dialog" aria-modal="true" aria-label={i18n.t("exchange.yourRecipient")} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <PaperSheet className="reveal__sheet" label={i18n.t("exchange.yourRecipient")} name={name} facts={facts} />
        <div className="pad reveal__actions">
          <Button onClick={onGo} autoFocus>
            {i18n.t("exchange.toWishlist")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function DrawnExchange() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const navigate = useNavigate();
  const recipient = useRecipient(view.id, true);
  const [pulled, markPulled] = usePulled(view);
  const [revealing, setRevealing] = useState(false);
  const name = recipient.data?.receiver.name ?? "";
  const facts = [i18n.t("groups.budget", { amount: i18n.money(view.details.budget) }), i18n.day(view.details.exchangeAt)];

  const finish = (go: boolean) => {
    markPulled();
    setRevealing(false);
    if (go) navigate(view.path("recipient"));
  };

  const exchangeDay = passed(view.details.exchangeAt);

  return (
    <ExchangeLayout
      title={i18n.t(exchangeDay ? "hello.day" : pulled ? "hello.santa" : "hello.pull", { name: view.firstName })}
      moment={{ at: view.details.exchangeAt, label: exchangeDay ? "exchange.exchangeWas" : "exchange.toExchange", live: !exchangeDay }}
    >
      {!view.myWishlistReady && (
        <Link to={view.path("wishlist")} className="xch__nudge">
          <Icon name="list" size={18} />
          <span>{i18n.t("exchange.emptyWishlist")}</span>
          <Icon name="chevronRight" size={18} />
        </Link>
      )}
      {pulled ? (
        <Link to={view.path("recipient")} className="slip-link" data-catch-snow>
          <span className="fav fav--glyph" aria-hidden="true">
            <Icon name="slip" size={20} />
          </span>
          <span className="line__main">
            <span className="kicker block">{i18n.t("exchange.yourRecipient")}</span>
            <span className="line__title">{name}</span>
          </span>
          <Icon name="chevronRight" className="line__end" />
        </Link>
      ) : (
        <StageSlider
          label={i18n.t("exchange.pull")}
          knob={<Icon name="slip" size={24} />}
          momentary
          disabled={!recipient.data}
          onComplete={() => window.setTimeout(() => setRevealing(true), 120)}
        />
      )}
      {revealing && <Reveal name={name} facts={facts} onGo={() => finish(true)} onClose={() => finish(false)} />}
    </ExchangeLayout>
  );
}

function RevealedExchange() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const pairs = usePairs(view.id, true);
  const santa = pairs.data?.find((p) => p.receiver?.id === view.me.id)?.giver;

  return (
    <ExchangeLayout
      title={i18n.t("hello.revealed", { name: view.firstName })}
      moment={{ at: view.details.exchangeAt, label: "exchange.exchangeWas", live: false }}
      stage={santa && <PaperSheet className="xch__sheet" label={i18n.t("exchange.yourSanta")} name={santa.name} />}
    >
      {santa && (
        <div className="pair">
          <span className="pair__who">
            <Avatar person={view.person(santa)} size={64} />
            <span>{santa.name}</span>
          </span>
          <span className="pair__gift">
            <Icon name="gift" size={22} />
          </span>
          <span className="pair__who">
            <Avatar person={view.person(view.me)} size={64} />
            <span>{i18n.t("group.you")}</span>
          </span>
        </div>
      )}
      <Link to={view.path("group")} className="btn btn--soft">
        <Icon name="users" size={20} />
        <span>{i18n.t("exchange.allPairs")}</span>
      </Link>
    </ExchangeLayout>
  );
}

export function ExchangeTab() {
  const view = useGroupView();
  if (view.revealed) return <RevealedExchange />;
  if (view.open) return <OpenExchange />;
  return <DrawnExchange />;
}
